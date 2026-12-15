import { BookOpen } from 'lucide-react';
import { Link } from 'react-router';

export default function Brand() {
  return (
    <Link to="/" className="inline-flex items-center gap-2.5 text-xl font-black tracking-tight">
      <span className="rounded-xl bg-indigo-600 p-2 text-white"><BookOpen size={22} /></span>
      IELTS Learn
    </Link>
  );
}
