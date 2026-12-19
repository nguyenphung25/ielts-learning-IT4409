export async function speak(word: string, audioUrl?: string): Promise<void> {
  if (audioUrl) {
    const audio = new Audio(audioUrl);
    await audio.play();
    return;
  }

  if (!('speechSynthesis' in window)) {
    throw new Error('Trình duyệt này chưa hỗ trợ phát âm.');
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(word);
  utterance.lang = 'en-US';
  utterance.rate = 0.88;
  window.speechSynthesis.speak(utterance);
}
