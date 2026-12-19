import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { sendResult, startSession } from '../api/practice.ts';
import QuestionView from '../components/practice/QuestionView.tsx';
import ResultScreen from '../components/practice/ResultScreen.tsx';
import SetupForm from '../components/practice/SetupForm.tsx';
import type { PracticeMode, Question, SessionInput } from '../types/practice.ts';

interface ResultInput {
  mode: PracticeMode;
  total: number;
  correct: number;
  wrongWordIds: number[];
}

export default function Practice() {
  const queryClient = useQueryClient();
  const [questions, setQuestions] = useState<Question[] | null>(null);
  const [index, setIndex] = useState(0);
  const [wrong, setWrong] = useState<Question[]>([]);
  const [result, setResult] = useState<{ xp: number } | null>(null);
  const [mode, setMode] = useState<PracticeMode>('choice');
  const [pendingResult, setPendingResult] = useState<ResultInput | null>(null);

  const start = useMutation({
    mutationFn: (input: SessionInput) => startSession(input),
    onSuccess: ({ questions: nextQuestions }, input) => {
      setQuestions(nextQuestions);
      setMode(input.mode);
      setIndex(0);
      setWrong([]);
      setResult(null);
      setPendingResult(null);
    },
  });
  const finish = useMutation({
    mutationFn: sendResult,
    onSuccess: (data) => {
      setResult(data);
      setPendingResult(null);
      void queryClient.invalidateQueries({ queryKey: ['home'] });
    },
  });

  function submitResult(input: ResultInput) {
    setPendingResult(input);
    finish.mutate(input);
  }

  function onAnswered(correct: boolean) {
    if (finish.isPending) return;
    if (!questions) return;
    const currentQuestion = questions[index];
    const nextWrong = correct ? wrong : [...wrong, currentQuestion];
    setWrong(nextWrong);

    if (index + 1 < questions.length) {
      setIndex(index + 1);
      return;
    }

    submitResult({
      mode,
      total: questions.length,
      correct: questions.length - nextWrong.length,
      wrongWordIds: nextWrong
        .map((question) => question.wordId)
        .filter((wordId): wordId is number => wordId !== null),
    });
  }

  function restart() {
    setQuestions(null);
    setIndex(0);
    setWrong([]);
    setResult(null);
    setPendingResult(null);
    finish.reset();
  }

  if (result && questions) {
    return (
      <main className="page-shell">
        <ResultScreen
          total={questions.length}
          wrong={wrong}
          xp={result.xp}
          onRetryWrong={() => {
            setQuestions(wrong);
            setIndex(0);
            setWrong([]);
            setResult(null);
          }}
          onRestart={restart}
        />
      </main>
    );
  }

  if (questions) {
    return (
      <main className="page-shell practice-page">
        <div className="page-heading">
          <div>
            <p className="eyebrow">LUYỆN TẬP CÁ NHÂN</p>
            <h1>Đang luyện tập</h1>
          </div>
          <button className="text-button" onClick={restart}>Thoát bài</button>
        </div>
        {finish.isError && pendingResult && (
          <div className="notice notice--error" role="alert">
            <span>{finish.error.message}</span>
            <button className="button button--secondary" disabled={finish.isPending} onClick={() => finish.mutate(pendingResult)}>
              Gửi lại kết quả
            </button>
          </div>
        )}
        {questions[index] && (
          <QuestionView
            key={questions[index].key}
            question={questions[index]}
            index={index}
            total={questions.length}
            onAnswered={onAnswered}
          />
        )}
      </main>
    );
  }

  return (
    <main className="page-shell practice-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">HỌC QUA THỰC HÀNH</p>
          <h1>Luyện tập từ vựng</h1>
          <p className="muted">Chọn nguồn từ và cách luyện phù hợp với bạn.</p>
        </div>
      </div>
      <SetupForm onStart={(input) => start.mutate(input)} pending={start.isPending} error={start.error} />
    </main>
  );
}
