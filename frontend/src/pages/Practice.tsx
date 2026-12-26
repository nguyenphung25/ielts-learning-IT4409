import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { sendResult, startSession } from '../api/practice.ts';
import MatchBoard from '../components/practice/MatchBoard.tsx';
import QuestionView from '../components/practice/QuestionView.tsx';
import ResultScreen from '../components/practice/ResultScreen.tsx';
import SetupForm from '../components/practice/SetupForm.tsx';
import { Emoji3D } from '../components/ui/Emoji3D.tsx';
import { Term } from '../components/ui/Term.tsx';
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
  const [seconds, setSeconds] = useState<number | null>(null);

  const start = useMutation({
    mutationFn: (input: SessionInput) => startSession(input),
    onSuccess: ({ questions: next }, input) => {
      setQuestions(next);
      setMode(input.mode);
      setIndex(0);
      setWrong([]);
      setResult(null);
      setPendingResult(null);
      setSeconds(null);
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

  function onAnswered(correct: boolean) {
    if (!questions || finish.isPending) return;
    const nextWrong = correct ? wrong : [...wrong, questions[index]];
    setWrong(nextWrong);

    if (index + 1 < questions.length) {
      setIndex(index + 1);
      return;
    }

    submitResult(nextWrong);
  }

  function onMatched(mistaken: Question[], elapsed: number) {
    if (finish.isPending) return;
    setWrong(mistaken);
    setSeconds(elapsed);
    submitResult(mistaken);
  }

  function submitResult(missed: Question[]) {
    if (!questions) return;
    const input = {
      mode,
      total: questions.length,
      correct: questions.length - missed.length,
      wrongWordIds: missed
        .map((question) => question.wordId)
        .filter((wordId): wordId is number => wordId !== null),
    };
    setPendingResult(input);
    finish.mutate(input);
  }

  function restart() {
    setQuestions(null);
    setIndex(0);
    setWrong([]);
    setResult(null);
    setPendingResult(null);
    setSeconds(null);
    finish.reset();
  }

  if (result && questions) {
    return (
      <ResultScreen
        total={questions.length}
        wrong={wrong}
        xp={result.xp}
        seconds={seconds}
        onRetryWrong={() => {
          setQuestions(wrong);
          setIndex(0);
          setWrong([]);
          setResult(null);
          setSeconds(null);
        }}
        onRestart={restart}
      />
    );
  }

  if (questions) {
    return (
      <div className="space-y-4">
        <header className="flex items-center justify-between gap-3">
          <div>
            <p className="muted text-xs font-extrabold tracking-widest">LUYỆN TẬP CÁ NHÂN</p>
            <h1 className="mt-1 text-2xl font-black">Đang luyện tập</h1>
          </div>
          <button className="btn-ghost" onClick={restart}>Thoát bài</button>
        </header>
        {finish.isError && pendingResult && (
          <div className="card flex flex-col justify-between gap-3 border-red-300 text-red-700 sm:flex-row sm:items-center" role="alert">
            <span>{finish.error.message}</span>
            <button className="btn-ghost" disabled={finish.isPending} onClick={() => finish.mutate(pendingResult)}>
              Gửi lại kết quả
            </button>
          </div>
        )}
        {mode === 'match' || mode === 'synonym' ? (
          <MatchBoard key={questions.map((question) => question.key).join('|')} questions={questions} onFinish={onMatched} />
        ) : questions[index] && (
          <QuestionView
            question={questions[index]}
            index={index}
            total={questions.length}
            onAnswered={onAnswered}
          />
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="bg-hero relative overflow-hidden rounded-3xl p-6 text-white shadow-glow [--hero-glow:var(--color-amber-400)] sm:p-8">
        <p className="text-xs font-extrabold tracking-widest text-white/80">HỌC QUA THỰC HÀNH</p>
        <h1 className="mt-1 text-2xl font-black sm:text-3xl">Luyện tập từ vựng</h1>
        <p className="mt-1 max-w-xl pr-20 text-sm text-white/90">Chọn dạng bài và nguồn từ phù hợp với bạn.</p>
        <Emoji3D emoji="🎯" size={72} className="absolute bottom-4 right-5 animate-float" />
      </header>
      <p className="muted text-sm">
        Tự nhớ lại câu trả lời (<Term k="active-recall">active recall</Term>) giúp từ vựng ở lại lâu hơn là chỉ đọc lại.
      </p>
      <SetupForm onStart={(input) => start.mutate(input)} pending={start.isPending} error={start.error} />
    </div>
  );
}
