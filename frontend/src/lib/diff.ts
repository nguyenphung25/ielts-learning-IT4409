export type DiffToken =
  | { word: string; state: 'correct' | 'missing' }
  | { word: string; state: 'wrong'; got: string };

export interface DiffResult {
  tokens: DiffToken[];
  correct: number;
  total: number;
  score: number;
}

const contractions: Record<string, string> = {
  "aren't": 'are not', "can't": 'can not', "couldn't": 'could not',
  "didn't": 'did not', "doesn't": 'does not', "don't": 'do not',
  "hadn't": 'had not', "hasn't": 'has not', "haven't": 'have not',
  "he's": 'he is', "here's": 'here is', "how's": 'how is', "i'm": 'i am',
  "isn't": 'is not', "it's": 'it is', "let's": 'let us', "mustn't": 'must not',
  "shan't": 'shall not', "she's": 'she is', "shouldn't": 'should not',
  "that's": 'that is', "there's": 'there is', "they're": 'they are',
  "wasn't": 'was not', "we're": 'we are', "weren't": 'were not',
  "what's": 'what is', "who's": 'who is', "won't": 'will not',
  "wouldn't": 'would not', "you're": 'you are', cannot: 'can not',
};

function tokenize(text: string) {
  const words = text.match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu) ?? [];
  const units = words.flatMap((word, index) => {
    const lower = word.normalize('NFKC').toLowerCase().replaceAll('’', "'");
    const expanded = Object.hasOwn(contractions, lower)
      ? contractions[lower]
      : lower.replace(/'re$/, ' are').replace(/'ve$/, ' have').replace(/'ll$/, ' will');
    return expanded.split(' ').map((normalized) => ({ normalized, word, index }));
  });
  return { words, units };
}

export function diffWords(expected: string, actual: string): DiffResult {
  const { words, units: reference } = tokenize(expected);
  const { units: answer } = tokenize(actual);
  const total = reference.length;

  // LCS giúp các từ phía sau giữ đúng vị trí khi người học bỏ sót một từ.
  const longest = Array.from({ length: total + 1 }, () => new Uint32Array(answer.length + 1));
  for (let i = total - 1; i >= 0; i--) {
    for (let j = answer.length - 1; j >= 0; j--) {
      longest[i][j] = reference[i].normalized === answer[j].normalized
        ? longest[i + 1][j + 1] + 1
        : Math.max(longest[i + 1][j], longest[i][j + 1]);
    }
  }

  const matches = words.map(() => ({ correct: 0, missing: 0, wrong: new Set<string>() }));
  let j = 0;
  for (let i = 0; i < total; i++) {
    const { normalized, index } = reference[i];
    const match = matches[index];
    while (j < answer.length && normalized !== answer[j].normalized &&
           longest[i][j + 1] === longest[i][j] && longest[i + 1][j] < longest[i][j]) {
      j++;
    }

    if (j < answer.length && normalized === answer[j].normalized) {
      match.correct++;
      j++;
    } else if (j < answer.length && longest[i + 1][j + 1] === longest[i][j]) {
      match.wrong.add(answer[j].word);
      j++;
    } else {
      match.missing++;
    }
  }

  const tokens: DiffToken[] = words.map((word, index) => {
    const match = matches[index];
    if (match.wrong.size) return { word, state: 'wrong', got: [...match.wrong].join(' ') };
    return { word, state: match.missing ? 'missing' : 'correct' };
  });

  const correct = matches.reduce((count, word) => count + word.correct, 0);
  return { tokens, correct, total, score: total ? correct / total : 0 };
}
