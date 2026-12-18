import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

type UserSupportRule = {
  triggers: string[];
  answer: string;
};

function parseKnowledgeBaseTxt(content: string, defaultFallback: string): { rules: UserSupportRule[]; fallback: string } {
  const lines = content.split('\n');
  const rules: UserSupportRule[] = [];
  let fallback = defaultFallback;

  let currentType: 'NONE' | 'TRIGGERS' | 'FALLBACK' = 'NONE';
  let inAnswer = false;
  let currentTriggers: string[] = [];
  let currentAnswerLines: string[] = [];

  const saveCurrent = () => {
    if (currentType === 'TRIGGERS' && currentTriggers.length > 0 && currentAnswerLines.length > 0) {
      const answer = currentAnswerLines.join('\n').trim();
      if (answer) {
        rules.push({ triggers: currentTriggers, answer });
      }
    } else if (currentType === 'FALLBACK' && currentAnswerLines.length > 0) {
      fallback = currentAnswerLines.join('\n').trim();
    }
    currentTriggers = [];
    currentAnswerLines = [];
    inAnswer = false;
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (/^\[TRIGGERS\]/i.test(line)) {
      saveCurrent();
      currentType = 'TRIGGERS';
      inAnswer = false;
      continue;
    }

    if (/^\[FALLBACK\]/i.test(line)) {
      saveCurrent();
      currentType = 'FALLBACK';
      inAnswer = true;
      continue;
    }

    if (/^\[ANSWER\]/i.test(line)) {
      inAnswer = true;
      continue;
    }

    // Ignore comment lines or divider lines starting with # or =
    if (/^[#=]/.test(line)) {
      continue;
    }

    if (currentType === 'TRIGGERS') {
      if (!inAnswer) {
        const parts = line.split(',').map((p) => p.trim()).filter(Boolean);
        currentTriggers.push(...parts);
      } else {
        currentAnswerLines.push(rawLine);
      }
    } else if (currentType === 'FALLBACK') {
      currentAnswerLines.push(rawLine);
    }
  }

  saveCurrent();
  return { rules, fallback };
}

function loadKnowledgeBaseTxt(): { rules: UserSupportRule[]; fallback: string } {
  const defaultFallback =
    "Welcome to Saarthi AI. What can I help you with today?";

  try {
    const chatDirectories = [
      path.join(process.cwd(), 'src', 'app', 'api', 'chat'),
      path.join(process.cwd(), 'frontend', 'src', 'app', 'api', 'chat'),
    ];
    const chatDirectory = chatDirectories.find((directory) =>
      fs.existsSync(path.join(directory, 'user-support-answers.txt'))
    );
    if (!chatDirectory) {
      return { rules: [], fallback: defaultFallback };
    }

    const txtPath = path.join(chatDirectory, 'user-support-answers.txt');
    return parseKnowledgeBaseTxt(fs.readFileSync(txtPath, 'utf-8'), defaultFallback);
  } catch (err) {
    console.error("Error reading chat knowledge base:", err);
    return { rules: [], fallback: defaultFallback };
  }
}

function normalizeSupportText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const supportStopWords = new Set(['a', 'an', 'and', 'are', 'for', 'in', 'is', 'it', 'my', 'of', 'the', 'to', 'with']);

function getTriggerSimilarity(message: string, trigger: string): number {
  const normalizeKeyword = (word: string) =>
    word.length > 4 && word.endsWith('s') && !word.endsWith('ss')
      ? word.slice(0, -1)
      : word;
  const messageWords = new Set(
    message.split(' ')
      .filter((word) => word.length > 2 && !supportStopWords.has(word))
      .map(normalizeKeyword)
  );
  const triggerWords = new Set(
    trigger.split(' ')
      .filter((word) => word.length > 2 && !supportStopWords.has(word))
      .map(normalizeKeyword)
  );
  const sharedWords = [...triggerWords].filter((word) => messageWords.has(word)).length;

  if (sharedWords < 2 || messageWords.size === 0 || triggerWords.size === 0) {
    return 0;
  }

  return sharedWords / Math.sqrt(messageWords.size * triggerWords.size);
}

function getUserAnswer(message: string, history?: { sender: string; text: string }[]): string {
  let cleanInput = normalizeSupportText(message);

  // Context-aware numeric input handling (e.g. user enters "1", "2", "5", etc.)
  const numericMatch = cleanInput.match(/^(\d{1,2})$/);
  if (numericMatch) {
    const num = parseInt(numericMatch[1], 10);
    // Find last bot message from history to determine category context
    const lastBotMessage = history
      ?.slice()
      .reverse()
      .find((m) => m.sender === 'bot')?.text.toLowerCase() || '';

    // Check if the previous message was the Main Menu (which lists multiple categories)
    const isMainMenu =
      lastBotMessage.includes('category') ||
      lastBotMessage.includes('main menu') ||
      (lastBotMessage.includes('hardware') && lastBotMessage.includes('software'));

    if (isMainMenu) {
      const defaultMap: Record<number, string> = {
        1: 'hardware',
        2: 'software',
        3: 'printer',
        4: 'computer',
        5: 'sap',
      };
      if (defaultMap[num]) cleanInput = defaultMap[num];
    } else if (lastBotMessage.includes('power') || lastBotMessage.includes('battery')) {
      const powerMap: Record<number, string> = {
        1: 'laptop not turning on',
        2: 'battery not charging issue',
        3: 'sudden power shutdown',
        4: 'charger adapter issue',
        5: 'raise it support ticket',
      };
      if (powerMap[num]) cleanInput = powerMap[num];
    } else if (lastBotMessage.includes('hardware')) {
      const hardwareMap: Record<number, string> = {
        1: 'keyboard issue',
        2: 'monitor display issue',
        3: 'mouse trackpad issue',
        4: 'power battery issue',
        5: 'overheating fan issue',
        6: 'audio speaker mic issue',
        7: 'storage hard drive issue',
        8: 'ram performance issue',
      };
      if (hardwareMap[num]) cleanInput = hardwareMap[num];
    } else if (lastBotMessage.includes('software')) {
      const softwareMap: Record<number, string> = {
        1: 'app crashing issue',
        2: 'windows update issue',
        3: 'slow performance issue',
        4: 'install uninstall issue',
        5: 'virus security issue',
        6: 'blue screen bsod issue',
        7: 'browser internet issue',
        8: 'file corruption dll issue',
        9: 'printer software issues',
        10: 'sap erp',
      };
      if (softwareMap[num]) cleanInput = softwareMap[num];
    } else if (lastBotMessage.includes('printer')) {
      const printerMap: Record<number, string> = {
        1: 'paper jam issue',
        2: 'printer offline spooler issue',
        3: 'print quality issue',
        4: 'printer wireless driver issue',
        5: 'stuck print queue issue',
        6: 'cartridge toner issue',
        7: 'scanner utility issue',
        8: 'ip network port issue',
      };
      if (printerMap[num]) cleanInput = printerMap[num];
    } else if (lastBotMessage.includes('computer')) {
      const computerMap: Record<number, string> = {
        1: 'computer not turning on',
        2: 'slow computer performance',
        3: 'computer freezing issue',
        4: 'computer overheating issue',
        5: 'computer blue screen bsod',
        6: 'computer no display issue',
        7: 'computer random reboot',
        8: 'computer virus infection',
      };
      if (computerMap[num]) cleanInput = computerMap[num];
    } else if (lastBotMessage.includes('sap') || lastBotMessage.includes('erp')) {
      const sapMap: Record<number, string> = {
        1: 'sap gui',
        2: 'sap login',
        3: 'sap connection',
        4: 'sap authorization',
        5: 'sap printing',
        6: 'sap performance',
        7: 'sap dump',
        8: 'sap license',
        9: 'raise it support ticket',
      };
      if (sapMap[num]) cleanInput = sapMap[num];
    } else {
      const defaultMap: Record<number, string> = {
        1: 'hardware',
        2: 'software',
        3: 'printer',
        4: 'computer',
        5: 'sap',
      };
      if (defaultMap[num]) cleanInput = defaultMap[num];
    }
  }

  const { rules, fallback } = loadKnowledgeBaseTxt();

  const paddedInput = ` ${cleanInput} `;
  const matchingTriggers = rules.flatMap((rule) =>
    rule.triggers
      .map((trigger) => ({ rule, trigger: normalizeSupportText(trigger) }))
      .filter(({ trigger }) => trigger && trigger !== "*")
  );
  matchingTriggers.sort((a, b) => {
    const aIsMenu = /^please select\b/i.test(a.rule.answer.trim());
    const bIsMenu = /^please select\b/i.test(b.rule.answer.trim());

    return Number(aIsMenu) - Number(bIsMenu) || b.trigger.length - a.trigger.length;
  });

  // Prefer specific answers over category menus, then check longest triggers first.
  const bestMatch = matchingTriggers.find(({ trigger }) =>
    paddedInput.includes(` ${trigger} `)
  );
  const similarMatch = matchingTriggers
    .map((match) => ({
      ...match,
      similarity: getTriggerSimilarity(cleanInput, match.trigger),
    }))
    .filter((match) => match.similarity >= 0.45 && !/^please select\b/i.test(match.rule.answer.trim()))
    .sort((a, b) => b.similarity - a.similarity || b.trigger.length - a.trigger.length)[0];

  const bestMatchIsSpecific = bestMatch
    && bestMatch.trigger.split(' ')
      .filter((word) => word.length > 2 && !supportStopWords.has(word)).length >= 2;
  const matchedRule = bestMatchIsSpecific ? bestMatch : similarMatch || bestMatch;
  console.log(`[CHAT_MATCH] message="${message}" clean="${cleanInput}" matched_trigger="${matchedRule?.trigger || 'NONE'}"`);

  return matchedRule?.rule.answer || fallback;
}

export async function POST(req: NextRequest) {
  try {
    const { history, message, role } = await req.json();

    if (typeof message !== 'string' || !message.trim()) {
      return NextResponse.json({ error: 'Message is required' }, { status: 400 });
    }
    if (role === 'admin') {
      return NextResponse.json({ error: 'Admin chat is not enabled.' }, { status: 501 });
    }
    if (role !== 'user') {
      return NextResponse.json({ error: 'Chat mode is missing. Refresh the page and try again.' }, { status: 400 });
    }

    return NextResponse.json({ response: getUserAnswer(message.trim(), history) });

  } catch (error) {
    console.error('Server Processing Error:', error);
    return NextResponse.json({ error: 'Unable to process this chat request.' }, { status: 500 });
  }
}
