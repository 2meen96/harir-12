import { useState, useRef, useEffect } from 'react';
import Markdown from 'react-markdown';
import { Send, Sparkles, Syringe, Crown } from 'lucide-react';
import { Link } from 'react-router-dom';
import { sendChatMessage } from '../services/ai';

interface Message {
  id: string;
  role: 'user' | 'model';
  content: string;
}

const QUICK_PROMPTS = [
  'ما الفرق بين الفيلر والبوتوكس وأيهما يناسب خطوط الجبهة والشفاه؟',
  'كيف أختار درجة صبغة الشعر المناسبة للبشرة الحنطية والدافئة؟',
  'اقترح لي خطة تحضيرية للعروس قبل الزفاف بشهر',
  'ما هي نصائح العناية بعد جلسة فيلر الشفاه وتحديد الفك؟'
];

export default function Chat() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'system-start',
      role: 'model',
      content:
        'مرحباً بكِ في **AESTHETICA** — المستشار التجميلي والسريري الذكي. كيف يمكنني مساعدتكِ اليوم في تنسيق إطلالتكِ أو الإجابة عن استفسارات الفيلر، البوتوكس، الشعر، وجناح العروس؟'
    }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async (customText?: string) => {
    const textToSend = (customText ?? input).trim();
    if (!textToSend || loading) return;
    if (!customText) setInput('');

    setMessages((prev) => [
      ...prev,
      { id: Date.now().toString(), role: 'user', content: textToSend }
    ]);
    setLoading(true);

    try {
      const history = messages.filter((m) => m.id !== 'system-start');
      const responseText = await sendChatMessage(history, textToSend);

      setMessages((prev) => [
        ...prev,
        { id: Date.now().toString(), role: 'model', content: responseText }
      ]);
    } catch (e: any) {
      console.error(e);
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now().toString(),
          role: 'model',
          content: 'عذراً، حدث خطأ مؤقت في الاتصال بالمستشار الذكي. يرجى المحاولة مرة أخرى.'
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div dir="rtl" className="flex flex-col flex-1 max-w-5xl mx-auto w-full px-6 py-8 md:py-12">
      {/* Header */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-brand-ink/20 pb-5">
        <div>
          <div className="text-xs font-bold text-brand-accent-text mb-1">
            المستشار التجميلي والسريري الذكي
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-brand-ink">
            استشارات الجمال والعناية السريرية الفورية
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            to="/filler-botox"
            className="lux-button px-3.5 py-2 text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Syringe className="w-3.5 h-3.5" />
            <span>عيادة الفيلر والبوتوكس</span>
          </Link>
          <Link
            to="/bride"
            className="lux-button px-3.5 py-2 text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Crown className="w-3.5 h-3.5" />
            <span>جناح العروس</span>
          </Link>
        </div>
      </div>

      {/* Quick Prompts */}
      <div className="flex flex-wrap items-center gap-2 mb-6">
        {QUICK_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => handleSend(prompt)}
            disabled={loading}
            className="px-3.5 py-2 rounded-xl bg-brand-elevated border border-brand-ink/25 hover:border-brand-ink hover:bg-brand-ink hover:text-brand-on-ink text-xs font-medium text-brand-ink transition-all cursor-pointer text-right"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Chat Conversation Stream */}
      <div className="flex-1 overflow-y-auto mb-6 space-y-4 p-5 rounded-2xl bg-brand-elevated border border-brand-ink/20 min-h-[380px] max-h-[540px]">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.role === 'user' ? 'justify-start' : 'justify-end'}`}
          >
            <div
              className={`max-w-[85%] rounded-2xl p-5 ${
                msg.role === 'user'
                  ? 'bg-brand-ink text-brand-on-ink border border-brand-ink shadow-sm'
                  : 'bg-brand-canvas text-brand-ink border border-brand-ink/25'
              }`}
            >
              <div
                className={`flex items-center gap-2 text-xs font-bold mb-2 ${
                  msg.role === 'user' ? 'text-brand-accent-on-dark' : 'text-brand-accent-text'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{msg.role === 'user' ? 'العميل' : 'المستشار التجميلي AESTHETICA'}</span>
              </div>
              <div className="font-sans leading-relaxed markdown-body text-sm">
                <Markdown>{msg.content}</Markdown>
              </div>
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex justify-end">
            <div className="max-w-[80%] rounded-2xl p-5 bg-brand-canvas border border-brand-ink/25">
              <span className="text-xs text-brand-ink/75 font-medium block mb-2">
                جاري إعداد التوصية التجميلية...
              </span>
              <div className="flex gap-2 mt-2">
                <div className="w-2 h-2 rounded-full bg-brand-ink animate-bounce" />
                <div
                  className="w-2 h-2 rounded-full bg-brand-ink animate-bounce"
                  style={{ animationDelay: '0.1s' }}
                />
                <div
                  className="w-2 h-2 rounded-full bg-brand-ink animate-bounce"
                  style={{ animationDelay: '0.2s' }}
                />
              </div>
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Input Composer */}
      <div className="relative">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSend()}
          placeholder="اكتبي سؤالكِ التجميلي أو الطبي هنا..."
          className="w-full bg-brand-elevated border-2 border-brand-ink/30 rounded-xl py-4 pr-5 pl-16 focus:outline-none focus:border-brand-ink transition-colors text-sm text-brand-ink placeholder:text-brand-ink/55 font-medium"
        />
        <button
          type="button"
          onClick={() => handleSend()}
          disabled={!input.trim() || loading}
          className="absolute left-2 top-2 bottom-2 px-4 bg-brand-accent hover:bg-brand-ink text-brand-on-accent hover:text-brand-on-ink border border-brand-ink rounded-lg flex items-center justify-center font-bold transition-colors disabled:opacity-40 cursor-pointer"
          aria-label="إرسال"
        >
          <Send className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
