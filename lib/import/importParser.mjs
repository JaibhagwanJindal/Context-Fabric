import zlib from 'node:zlib';
import path from 'node:path';

export const MAX_IMPORT_FILE_BYTES = 5 * 1024 * 1024; // 5 MB upload cap
export const MAX_ZIP_ENTRIES = 50;
export const MAX_ZIP_ENTRY_UNCOMPRESSED_BYTES = 10 * 1024 * 1024; // 10 MB per file
export const MAX_ZIP_TOTAL_UNCOMPRESSED_BYTES = 20 * 1024 * 1024; // 20 MB total

export class ImportValidationError extends Error {
  constructor(message, code = 'IMPORT_VALIDATION_ERROR', statusCode = 400) {
    super(message);
    this.name = 'ImportValidationError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

/**
 * Safely extracts text files (.json, .md, .markdown, .txt) from a ZIP Buffer
 * using Node built-in zlib without executing files or allowing path traversal/zip bombs.
 */
export function extractFilesFromZipBuffer(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 22) {
    throw new ImportValidationError('Invalid or empty ZIP archive.');
  }

  // Locate End of Central Directory (EOCD) signature 0x06054b50
  let eocdOffset = -1;
  const minOffset = Math.max(0, buffer.length - 65557);
  for (let i = buffer.length - 22; i >= minOffset; i -= 1) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new ImportValidationError('Invalid ZIP archive: End of Central Directory not found.');
  }

  const totalEntries = buffer.readUInt16LE(eocdOffset + 10);
  const centralDirSize = buffer.readUInt32LE(eocdOffset + 12);
  const centralDirOffset = buffer.readUInt32LE(eocdOffset + 16);

  if (centralDirOffset + centralDirSize > buffer.length) {
    throw new ImportValidationError('Corrupted ZIP central directory bounds.');
  }

  const extracted = [];
  let cursor = centralDirOffset;
  let totalUncompressed = 0;
  let inspected = 0;

  while (cursor < centralDirOffset + centralDirSize && inspected < totalEntries) {
    if (cursor + 46 > buffer.length || buffer.readUInt32LE(cursor) !== 0x02014b50) {
      break;
    }
    inspected += 1;
    if (inspected > MAX_ZIP_ENTRIES) {
      throw new ImportValidationError(
        `ZIP archive exceeds maximum allowed ${MAX_ZIP_ENTRIES} entries.`
      );
    }

    const compressionMethod = buffer.readUInt16LE(cursor + 10);
    const compressedSize = buffer.readUInt32LE(cursor + 20);
    const uncompressedSize = buffer.readUInt32LE(cursor + 24);
    const fileNameLen = buffer.readUInt16LE(cursor + 28);
    const extraLen = buffer.readUInt16LE(cursor + 30);
    const commentLen = buffer.readUInt16LE(cursor + 32);
    const localHeaderOffset = buffer.readUInt32LE(cursor + 42);

    const rawName = buffer
      .subarray(cursor + 46, cursor + 46 + fileNameLen)
      .toString('utf8');
    cursor += 46 + fileNameLen + extraLen + commentLen;

    // Reject path traversal or null bytes
    if (
      rawName.includes('\0') ||
      rawName.includes('..') ||
      rawName.startsWith('/') ||
      rawName.startsWith('\\')
    ) {
      throw new ImportValidationError(
        `Unsafe entry path rejected inside ZIP archive: "${rawName}".`
      );
    }

    if (rawName.endsWith('/')) continue; // skip directories

    const ext = path.extname(rawName).toLowerCase();
    if (!['.json', '.md', '.markdown', '.txt'].includes(ext)) {
      continue; // ignore non-text assets safely
    }

    if (uncompressedSize > MAX_ZIP_ENTRY_UNCOMPRESSED_BYTES) {
      throw new ImportValidationError(
        `ZIP entry "${rawName}" exceeds ${MAX_ZIP_ENTRY_UNCOMPRESSED_BYTES} byte uncompressed limit.`
      );
    }

    if (localHeaderOffset + 30 > buffer.length || buffer.readUInt32LE(localHeaderOffset) !== 0x04034b50) {
      throw new ImportValidationError(`Invalid local file header for "${rawName}".`);
    }

    const lfhNameLen = buffer.readUInt16LE(localHeaderOffset + 26);
    const lfhExtraLen = buffer.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + lfhNameLen + lfhExtraLen;
    const dataEnd = dataStart + compressedSize;

    if (dataEnd > buffer.length) {
      throw new ImportValidationError(`Truncated compressed payload for "${rawName}".`);
    }

    const compressedSlice = buffer.subarray(dataStart, dataEnd);
    let contentBuf;
    if (compressionMethod === 0) {
      contentBuf = compressedSlice;
    } else if (compressionMethod === 8) {
      contentBuf = zlib.inflateRawSync(compressedSlice, {
        maxOutputLength: MAX_ZIP_ENTRY_UNCOMPRESSED_BYTES,
      });
    } else {
      throw new ImportValidationError(
        `Unsupported ZIP compression method (${compressionMethod}) for "${rawName}".`
      );
    }

    totalUncompressed += contentBuf.length;
    if (totalUncompressed > MAX_ZIP_TOTAL_UNCOMPRESSED_BYTES) {
      throw new ImportValidationError(
        'ZIP archive exceeds maximum total uncompressed safety limit (20 MB).'
      );
    }

    extracted.push({
      fileName: rawName,
      ext,
      content: contentBuf.toString('utf8'),
    });
  }

  if (extracted.length === 0) {
    throw new ImportValidationError(
      'No supported .json, .md, or .txt files were found inside the ZIP archive.'
    );
  }

  return extracted;
}

function normalizeIsoTimestamp(raw) {
  if (!raw) return null;
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const ms = raw > 1e12 ? raw : raw * 1000;
    return new Date(ms).toISOString();
  }
  const parsed = Date.parse(String(raw));
  return Number.isNaN(parsed) ? null : new Date(parsed).toISOString();
}

function buildPreviewCandidateEntriesFromConversation(conv, sourceLabel) {
  const userMsgs = conv.messages.filter((m) => m.role === 'user');
  const assistantMsgs = conv.messages.filter((m) => m.role === 'assistant');

  const firstPrompt = userMsgs[0]?.content || '';
  const summaryBody = assistantMsgs[0]?.content || conv.messages[0]?.content || '';
  if (!summaryBody.trim()) return [];

  const snippet = summaryBody.trim().slice(0, 600);
  const promptLead = firstPrompt ? `Prompt context: ${firstPrompt.trim().slice(0, 180)}\n\n` : '';

  return [
    {
      previewId: `cand_${conv.previewId}`,
      title: `${conv.title}`.slice(0, 120),
      content: `${promptLead}Imported takeaway (${sourceLabel}):\n${snippet}`,
      tags: ['imported', sourceLabel],
      sensitivity: 'standard',
      fromConversationPreviewId: conv.previewId,
    },
  ];
}

/**
 * Parses ChatGPT official conversations.json export structure.
 * Verified schema: array of objects with { id/conversation_id, title, create_time, update_time, current_node, mapping }.
 */
export function parseChatGptConversationsJson(parsed) {
  if (!Array.isArray(parsed)) {
    throw new ImportValidationError(
      'ChatGPT conversations.json must be a JSON array of conversation objects.'
    );
  }

  const conversations = [];
  const extractedEntries = [];

  for (let i = 0; i < parsed.length; i += 1) {
    const item = parsed[i];
    if (!item || typeof item !== 'object' || !item.mapping || typeof item.mapping !== 'object') {
      throw new ImportValidationError(
        `Item #${i + 1} does not match ChatGPT conversations.json mapping format.`
      );
    }

    // Walk from current_node backward if present, otherwise traverse mapping entries by create_time
    const orderedNodes = [];
    const seen = new Set();
    if (item.current_node && item.mapping[item.current_node]) {
      let cursorId = item.current_node;
      while (cursorId && !seen.has(cursorId)) {
        seen.add(cursorId);
        const node = item.mapping[cursorId];
        if (!node) break;
        orderedNodes.push(node);
        cursorId = node.parent;
      }
      orderedNodes.reverse();
    } else {
      const nodes = Object.values(item.mapping).sort(
        (a, b) => (a?.message?.create_time || 0) - (b?.message?.create_time || 0)
      );
      orderedNodes.push(...nodes);
    }

    const messages = [];
    for (const node of orderedNodes) {
      const msg = node?.message;
      if (!msg) continue;
      const role = msg.author?.role;
      if (!['user', 'assistant'].includes(role)) continue;
      const parts = Array.isArray(msg.content?.parts) ? msg.content.parts : [];
      const text = parts
        .filter((p) => typeof p === 'string')
        .join('\n')
        .trim();
      if (!text) continue;
      messages.push({
        role,
        content: text,
        timestamp: normalizeIsoTimestamp(msg.create_time),
      });
    }

    if (messages.length === 0) continue;

    const conv = {
      previewId: `conv_${i + 1}`,
      externalId: String(item.conversation_id || item.id || `chatgpt_${i + 1}`),
      title: String(item.title || `ChatGPT Conversation ${i + 1}`).trim(),
      createdAtSource: normalizeIsoTimestamp(item.create_time),
      updatedAtSource: normalizeIsoTimestamp(item.update_time),
      messageCount: messages.length,
      messages,
    };
    conversations.push(conv);
    extractedEntries.push(...buildPreviewCandidateEntriesFromConversation(conv, 'chatgpt'));
  }

  return {
    parserUsed: 'chatgpt-conversations-json',
    conversations,
    extractedEntries,
  };
}

function formatStructuredValue(val) {
  if (val === null || val === undefined) return '';
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  if (Array.isArray(val)) {
    return val
      .map((item) => {
        if (typeof item === 'string') return `- ${item}`;
        if (item && typeof item === 'object') {
          const label = item.title || item.name || item.decision || item.summary || item.item || '';
          const rest = Object.entries(item)
            .filter(([k]) => !['title', 'name'].includes(k))
            .map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`)
            .join(' | ');
          return label ? `- **${label}**${rest ? ` (${rest})` : ''}` : `- ${rest}`;
        }
        return `- ${String(item)}`;
      })
      .join('\n');
  }
  if (typeof val === 'object') {
    return Object.entries(val)
      .filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== '')
      .map(([k, v]) => `- **${k}:** ${typeof v === 'object' ? JSON.stringify(v, null, 2) : v}`)
      .join('\n');
  }
  return String(val);
}

/**
 * Parses Context Fabric Guided Migration JSON (format: "context-fabric-migration", version "1.0").
 */
export function parseContextFabricMigrationJson(parsed) {
  const provider = String(parsed?.source?.provider || 'ai-migration').trim();
  const exportDate = String(parsed?.source?.export_date || '').trim();
  const extractedEntries = [];
  let seq = 1;

  const pushEntry = (title, content, tags = [], category = 'migration') => {
    const cleanContent = String(content || '').trim();
    if (!cleanContent) return;
    extractedEntries.push({
      previewId: `cand_mig_${seq++}`,
      title: String(title).slice(0, 120),
      content: cleanContent.slice(0, 6000),
      tags: Array.from(new Set(['migration', provider.toLowerCase(), category, ...tags].filter(Boolean))),
      sensitivity: 'standard',
    });
  };

  // Object sections
  const objectSections = [
    ['profile', 'Identity & Background Profile', 'identity'],
    ['professional_context', 'Professional Profile & Expertise', 'professional'],
    ['technical_context', 'Technical Stack, Tools & Environments', 'technical'],
    ['business_context', 'Business & Organisational Context', 'business'],
  ];
  for (const [key, title, tag] of objectSections) {
    const val = parsed[key];
    if (val && typeof val === 'object' && Object.keys(val).length > 0) {
      pushEntry(title, formatStructuredValue(val), [tag], key);
    }
  }

  // Projects array -> one structured entry per project
  if (Array.isArray(parsed.projects)) {
    parsed.projects.forEach((proj, idx) => {
      if (!proj || typeof proj !== 'object') return;
      const name = proj.name || proj.project_name || proj.title || `Migrated Project ${idx + 1}`;
      const body = formatStructuredValue(proj);
      pushEntry(`Project: ${name}`, body, ['project'], 'projects');
    });
  }

  // Array sections
  const arraySections = [
    ['preferences', 'Communication & Working Preferences', 'preferences'],
    ['workflows', 'Recurring Workflows & Processes', 'workflows'],
    ['decisions', 'Key Decisions & Reasoning', 'decisions'],
    ['goals', 'Long-Term Goals & Ambitions', 'goals'],
    ['commitments', 'Current Commitments & Next Steps', 'commitments'],
    ['relationships', 'Important People & Working Relationships', 'relationships'],
    ['reusable_knowledge', 'Reusable Knowledge & Instructions', 'knowledge'],
    ['uncertainties', 'Uncertainties & Open Questions', 'uncertainties'],
    ['historical_context', 'Historical Context & Past Decisions', 'historical'],
  ];

  for (const [key, title, tag] of arraySections) {
    const arr = parsed[key];
    if (Array.isArray(arr) && arr.length > 0) {
      // Group concise lists or split large decision/knowledge entries cleanly
      if (key === 'decisions' || key === 'reusable_knowledge') {
        arr.forEach((item, idx) => {
          if (typeof item === 'string') {
            pushEntry(`${title} #${idx + 1}`, item, [tag], key);
          } else if (item && typeof item === 'object') {
            const itemTitle =
              item.title || item.decision || item.topic || `${title} #${idx + 1}`;
            pushEntry(itemTitle, formatStructuredValue(item), [tag], key);
          }
        });
      } else {
        pushEntry(title, formatStructuredValue(arr), [tag], key);
      }
    }
  }

  if (extractedEntries.length === 0) {
    throw new ImportValidationError(
      'The context-fabric-migration JSON contains no populated categories or projects.'
    );
  }

  return {
    parserUsed: 'context-fabric-migration-v1',
    migrationMeta: {
      provider,
      exportDate,
      version: parsed.version || '1.0',
    },
    conversations: [],
    extractedEntries,
  };
}

/**
 * Parses Generic JSON (supports Context Fabric export packages and generic conversation/entry JSON).
 */
export function parseGenericJsonImport(parsed, sourceLabel = 'generic-json') {
  if (
    parsed &&
    typeof parsed === 'object' &&
    !Array.isArray(parsed) &&
    parsed.format === 'context-fabric-migration'
  ) {
    return parseContextFabricMigrationJson(parsed);
  }
  const conversations = [];
  const extractedEntries = [];

  // 1. Context Fabric portable export package round-trip support
  if (
    parsed &&
    typeof parsed === 'object' &&
    !Array.isArray(parsed) &&
    parsed.format === 'context-fabric-export-v1'
  ) {
    const entries = Array.isArray(parsed.entries) ? parsed.entries : [];
    entries.forEach((e, idx) => {
      if (e?.title && e?.content) {
        extractedEntries.push({
          previewId: `cand_cf_${idx + 1}`,
          title: String(e.title).trim(),
          content: String(e.content).trim(),
          tags: Array.isArray(e.tags) ? e.tags : ['reimported'],
          sensitivity: ['standard', 'confidential', 'secret'].includes(e.sensitivity)
            ? e.sensitivity
            : 'standard',
          originalContextPath: e.contextPath || null,
        });
      }
    });

    const convs = Array.isArray(parsed.importedConversations)
      ? parsed.importedConversations
      : [];
    convs.forEach((c, idx) => {
      if (Array.isArray(c?.messages) && c.messages.length > 0) {
        conversations.push({
          previewId: `conv_cf_${idx + 1}`,
          externalId: String(c.externalId || c.id || `cf_${idx + 1}`),
          title: String(c.title || `Imported Conversation ${idx + 1}`),
          createdAtSource: normalizeIsoTimestamp(c.createdAtSource || c.createdAt),
          messageCount: c.messages.length,
          messages: c.messages,
        });
      }
    });

    return {
      parserUsed: 'context-fabric-export-v1',
      conversations,
      extractedEntries,
    };
  }

  // 2. Detect ChatGPT mapping format automatically if uploaded under generic-json
  if (Array.isArray(parsed) && parsed[0]?.mapping) {
    return parseChatGptConversationsJson(parsed);
  }

  const list = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.conversations)
      ? parsed.conversations
      : Array.isArray(parsed?.entries)
        ? parsed.entries
        : [parsed];

  list.forEach((item, idx) => {
    if (!item || typeof item !== 'object') return;
    const rawMessages = item.messages || item.chat_messages || item.turns;
    if (Array.isArray(rawMessages) && rawMessages.length > 0) {
      const messages = rawMessages
        .map((m) => {
          const rawRole = String(m.role || m.sender || m.author?.role || 'user').toLowerCase();
          const role = rawRole === 'assistant' || rawRole === 'model' ? 'assistant' : 'user';
          const text = String(m.content || m.text || (Array.isArray(m.parts) ? m.parts.join('\n') : '')).trim();
          if (!text) return null;
          return {
            role,
            content: text,
            timestamp: normalizeIsoTimestamp(m.timestamp || m.created_at || m.create_time),
          };
        })
        .filter(Boolean);

      if (messages.length > 0) {
        const conv = {
          previewId: `conv_${idx + 1}`,
          externalId: String(item.id || item.uuid || `${sourceLabel}_${idx + 1}`),
          title: String(item.title || item.name || `Conversation ${idx + 1}`).trim(),
          createdAtSource: normalizeIsoTimestamp(item.createdAt || item.created_at || item.create_time),
          messageCount: messages.length,
          messages,
        };
        conversations.push(conv);
        extractedEntries.push(...buildPreviewCandidateEntriesFromConversation(conv, sourceLabel));
      }
      return;
    }

    if (item.title && (item.content || item.text || item.body)) {
      extractedEntries.push({
        previewId: `cand_entry_${idx + 1}`,
        title: String(item.title).trim(),
        content: String(item.content || item.text || item.body).trim(),
        tags: Array.isArray(item.tags) ? item.tags.map(String) : ['imported', sourceLabel],
        sensitivity: ['standard', 'confidential', 'secret'].includes(item.sensitivity)
          ? item.sensitivity
          : 'standard',
      });
    }
  });

  if (conversations.length === 0 && extractedEntries.length === 0) {
    throw new ImportValidationError(
      'No recognizable conversations or structured entries were found in the JSON payload.'
    );
  }

  return {
    parserUsed: sourceLabel === 'generic-json' ? 'generic-json' : `${sourceLabel}-generic-fallback`,
    conversations,
    extractedEntries,
  };
}

/**
 * Parses Markdown / text documents into conversations (if chat markers exist) and structured entries.
 */
export function parseMarkdownImport(text, fileName = 'import.md', sourceLabel = 'markdown') {
  const clean = String(text || '').trim();
  if (!clean) {
    throw new ImportValidationError('Uploaded Markdown/text file is empty.');
  }

  const conversations = [];
  const extractedEntries = [];

  // Detect **User:** / **Assistant:** or ### User / ### Assistant turns
  const turnRegex =
    /(?:^|\n)(?:#{1,4}\s*|\*\*)(User|Human|Prompt|Assistant|Model|AI|ChatGPT|Claude|Gemini)(?:\*\*)?:?\s*\n?([\s\S]*?)(?=(?:\n(?:#{1,4}\s*|\*\*)(?:User|Human|Prompt|Assistant|Model|AI|ChatGPT|Claude|Gemini)(?:\*\*)?:?)|$)/gi;
  const turns = [];
  let match;
  while ((match = turnRegex.exec(clean)) !== null) {
    const label = match[1].toLowerCase();
    const role = ['user', 'human', 'prompt'].includes(label) ? 'user' : 'assistant';
    const content = match[2].trim();
    if (content) turns.push({ role, content, timestamp: null });
  }

  if (turns.length >= 2) {
    const titleMatch = clean.match(/^#\s+(.+)$/m);
    const conv = {
      previewId: 'conv_md_1',
      externalId: fileName,
      title: titleMatch ? titleMatch[1].trim() : fileName.replace(/\.(md|markdown|txt)$/i, ''),
      createdAtSource: null,
      messageCount: turns.length,
      messages: turns,
    };
    conversations.push(conv);
  }

  // Split Markdown headings (## or ###) into reusable candidate entries
  const sections = clean.split(/\n(?=#{1,3}\s+)/);
  sections.forEach((sec, idx) => {
    const lines = sec.trim().split('\n');
    if (lines.length === 0) return;
    const headingMatch = lines[0].match(/^#{1,3}\s+(.+)$/);
    const title = headingMatch
      ? headingMatch[1].trim()
      : `${fileName.replace(/\.(md|markdown|txt)$/i, '')} (Section ${idx + 1})`;
    const body = (headingMatch ? lines.slice(1) : lines).join('\n').trim();
    if (!body) return;
    extractedEntries.push({
      previewId: `cand_md_${idx + 1}`,
      title: title.slice(0, 120),
      content: body.slice(0, 4000),
      tags: ['imported', 'markdown'],
      sensitivity: 'standard',
    });
  });

  if (extractedEntries.length === 0 && conversations.length === 0) {
    extractedEntries.push({
      previewId: 'cand_md_1',
      title: fileName.replace(/\.(md|markdown|txt)$/i, ''),
      content: clean.slice(0, 4000),
      tags: ['imported', 'markdown'],
      sensitivity: 'standard',
    });
  }

  return {
    parserUsed: sourceLabel === 'markdown' ? 'markdown' : `${sourceLabel}-markdown-fallback`,
    conversations,
    extractedEntries,
  };
}

export function parseImportPayload({
  source = 'generic-json',
  fileName = 'import.json',
  buffer = null,
  contentText = '',
}) {
  const validSources = new Set(['chatgpt', 'claude', 'gemini', 'generic-json', 'markdown']);
  const normalizedSource = validSources.has(source) ? source : 'generic-json';

  if (buffer && buffer.length > MAX_IMPORT_FILE_BYTES) {
    throw new ImportValidationError(
      `File size (${buffer.length} bytes) exceeds 5 MB upload limit.`,
      'FILE_TOO_LARGE',
      413
    );
  }
  if (!buffer && Buffer.byteLength(String(contentText || ''), 'utf8') > MAX_IMPORT_FILE_BYTES) {
    throw new ImportValidationError('Content exceeds 5 MB limit.', 'FILE_TOO_LARGE', 413);
  }

  const ext = path.extname(String(fileName || '')).toLowerCase();
  const warnings = [];

  if (normalizedSource === 'claude' || normalizedSource === 'gemini') {
    warnings.push(
      `${normalizedSource.toUpperCase()} native export adapter is in preview: parsed via generic JSON/Markdown conversation fallback.`
    );
  }

  let filesToParse = [];
  if (ext === '.zip') {
    if (!buffer) {
      throw new ImportValidationError('Binary buffer is required to parse .zip archives.');
    }
    const zipFiles = extractFilesFromZipBuffer(buffer);
    // Prioritize conversations.json if present (e.g. ChatGPT export.zip)
    const convJson = zipFiles.find((f) => path.basename(f.fileName).toLowerCase() === 'conversations.json');
    filesToParse = convJson ? [convJson] : zipFiles.slice(0, 10);
    if (zipFiles.length > filesToParse.length) {
      warnings.push(
        `Previewed first ${filesToParse.length} supported text files out of ${zipFiles.length} in archive.`
      );
    }
  } else {
    const text = buffer ? buffer.toString('utf8') : String(contentText || '');
    if (!text.trim()) {
      throw new ImportValidationError('Uploaded file or content is empty.');
    }
    filesToParse = [{ fileName, ext: ext || (normalizedSource === 'markdown' ? '.md' : '.json'), content: text }];
  }

  const allConversations = [];
  const allEntries = [];
  const parsersUsed = new Set();

  for (const f of filesToParse) {
    let rawContent = f.content;
    // Strip optional markdown ```json ... ``` wrapper (exact or embedded in LLM prose) if not already raw JSON
    const initialTrimmed = rawContent.trim();
    if (!initialTrimmed.startsWith('{') && !initialTrimmed.startsWith('[')) {
      const exactFence = initialTrimmed.match(/^```(?:json)?\s*\r?\n([\s\S]*?)\r?\n```$/i);
      const embeddedJsonFence = exactFence || rawContent.match(/```json\s*\r?\n([\s\S]*?)\r?\n```/i);
      if (embeddedJsonFence) {
        rawContent = embeddedJsonFence[1];
      }
    }

    const trimmed = rawContent.trim();
    const looksLikeJson = trimmed.startsWith('{') || trimmed.startsWith('[');

    if (
      !looksLikeJson &&
      (f.ext === '.md' || f.ext === '.markdown' || f.ext === '.txt' || normalizedSource === 'markdown')
    ) {
      const parsedMd = parseMarkdownImport(rawContent, f.fileName, normalizedSource);
      parsersUsed.add(parsedMd.parserUsed);
      allConversations.push(...parsedMd.conversations);
      allEntries.push(...parsedMd.extractedEntries);
      continue;
    }

    let jsonData;
    try {
      jsonData = JSON.parse(rawContent);
    } catch {
      throw new ImportValidationError(
        `Failed to parse "${f.fileName}" as valid JSON.`
      );
    }

    let parsedJson;
    if (
      jsonData &&
      typeof jsonData === 'object' &&
      !Array.isArray(jsonData) &&
      jsonData.format === 'context-fabric-migration'
    ) {
      parsedJson = parseContextFabricMigrationJson(jsonData);
      // Clear fallback warning when structured Context Fabric migration format is detected
      warnings.length = 0;
    } else if (normalizedSource === 'chatgpt') {
      parsedJson = parseChatGptConversationsJson(jsonData);
    } else {
      parsedJson = parseGenericJsonImport(jsonData, normalizedSource);
    }

    parsersUsed.add(parsedJson.parserUsed);
    allConversations.push(...parsedJson.conversations);
    allEntries.push(...parsedJson.extractedEntries);
  }

  return {
    source: normalizedSource,
    fileName,
    parserUsed: Array.from(parsersUsed).join(', '),
    warnings,
    conversations: allConversations,
    extractedEntries: allEntries,
  };
}
