export interface ImportedMcqQuestion {
  question_text: string;
  options: string[];
  correct_option: number;
  explanation: string | null;
}

function normalizeHeader(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/^\uFEFF/, "")
    .replace(/[\s_-]+/g, "");
}

function normalizeAnswer(value: string): string {
  return value.trim().toLocaleLowerCase();
}

function findHeader(headers: string[], candidates: string[]): number {
  const normalizedCandidates = candidates.map(normalizeHeader);
  return headers.findIndex((header) => normalizedCandidates.includes(normalizeHeader(header)));
}

function splitOptions(value: unknown): string[] {
  const text = String(value ?? "").trim();
  if (!text) return [];

  if (text.startsWith("[") && text.endsWith("]")) {
    try {
      const parsed: unknown = JSON.parse(text);
      if (Array.isArray(parsed)) return parsed.map((option) => String(option).trim()).filter(Boolean);
    } catch {
      return [];
    }
  }

  return text.split(/[\n|]/).map((option) => option.trim()).filter(Boolean);
}

function correctOptionIndex(answer: unknown, options: string[]): number {
  const text = String(answer ?? "").trim();
  const number = Number(text);
  if (text && Number.isInteger(number)) {
    if (number === 0) return 0;
    if (number >= 1 && number <= options.length) return number - 1;
  }

  const letterIndex: Record<string, number> = {
    a: 0,
    b: 1,
    c: 2,
    d: 3,
    e: 4,
    f: 5,
    أ: 0,
    ب: 1,
    ج: 2,
    د: 3,
    ه: 4,
    و: 5,
  };
  const letter = text.toLocaleLowerCase().replace(/[\s).،]/g, "");
  if (letter in letterIndex && letterIndex[letter] < options.length) return letterIndex[letter];

  return options.findIndex((option) => normalizeAnswer(option) === normalizeAnswer(text));
}

export function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted) {
      if (character === '"' && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        field += character;
      }
    } else if (character === '"' && field.length === 0) {
      quoted = true;
    } else if (character === ",") {
      row.push(field);
      field = "";
    } else if (character === "\n" || character === "\r") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      if (character === "\r" && text[index + 1] === "\n") index += 1;
    } else {
      field += character;
    }
  }

  if (quoted) throw new Error("يوجد اقتباس غير مغلق في ملف CSV.");
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

export function parseMcqImportRows(rows: unknown[][]): {
  questions: ImportedMcqQuestion[];
  errors: string[];
} {
  if (rows.length < 2) {
    return { questions: [], errors: ["الملف لا يحتوي على صفوف أسئلة."] };
  }

  const headers = rows[0].map((cell) => String(cell ?? ""));
  const questionIndex = findHeader(headers, ["question", "question_text", "السؤال", "نص السؤال"]);
  const optionsIndex = findHeader(headers, ["options", "الخيارات", "الاختيارات"]);
  const correctIndex = findHeader(headers, [
    "correct",
    "answer",
    "correct_answer",
    "correct_option",
    "الإجابة الصحيحة",
    "الاجابة الصحيحة",
    "الإجابة",
  ]);
  const explanationIndex = findHeader(headers, ["explanation", "شرح", "الشرح", "تفسير"]);
  const optionColumns = headers
    .map((header, index) => ({ header: normalizeHeader(header), index }))
    .filter(({ header }) =>
      /^(?:option|choice)\d+$/.test(header) ||
      /^(?:الخيار|الاختيار)\d+$/.test(header)
    )
    .sort((a, b) => a.index - b.index)
    .map(({ index }) => index);

  if (questionIndex < 0 || correctIndex < 0 || (optionsIndex < 0 && optionColumns.length < 2)) {
    return {
      questions: [],
      errors: [
        "العناوين المطلوبة: السؤال، الخيارات (أو أعمدة الخيار 1 وما بعدها)، والإجابة الصحيحة. الشرح اختياري.",
      ],
    };
  }

  const questions: ImportedMcqQuestion[] = [];
  const errors: string[] = [];

  rows.slice(1).forEach((row, rowOffset) => {
    const rowNumber = rowOffset + 2;
    if (row.every((cell) => String(cell ?? "").trim() === "")) return;

    const questionText = String(row[questionIndex] ?? "").trim();
    const columnOptions = optionColumns.map((index) => String(row[index] ?? "").trim());
    while (columnOptions.length > 0 && !columnOptions[columnOptions.length - 1]) {
      columnOptions.pop();
    }
    const options = optionsIndex >= 0 ? splitOptions(row[optionsIndex]) : columnOptions;

    if (!questionText) {
      errors.push(`الصف ${rowNumber}: نص السؤال فارغ.`);
      return;
    }
    if (options.length < 2 || options.length > 6) {
      errors.push(`الصف ${rowNumber}: يجب إدخال من خيارين إلى ستة خيارات.`);
      return;
    }
    if (options.some((option) => !option)) {
      errors.push(`الصف ${rowNumber}: يوجد خيار فارغ.`);
      return;
    }

    const correctOption = correctOptionIndex(row[correctIndex], options);
    if (correctOption < 0) {
      errors.push(`الصف ${rowNumber}: الإجابة الصحيحة لا تطابق أي خيار.`);
      return;
    }

    questions.push({
      question_text: questionText,
      options,
      correct_option: correctOption,
      explanation: explanationIndex >= 0
        ? String(row[explanationIndex] ?? "").trim() || null
        : null,
    });
  });

  if (questions.length === 0 && errors.length === 0) {
    errors.push("لا يوجد صفوف أسئلة للاستيراد.");
  }

  return { questions, errors };
}
