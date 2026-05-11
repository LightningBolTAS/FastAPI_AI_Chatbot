import { useState, useEffect, useRef } from 'react';
import { db } from '../lib/firebase';
import { collection, query, orderBy, onSnapshot, addDoc, serverTimestamp, updateDoc, doc, setDoc } from 'firebase/firestore';
import { Message, Conversation } from '../types';
import { chatWithAI } from '../services/gemini';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Send, Bot, User as UserIcon, Sparkles, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import ReactMarkdown from 'react-markdown';
import { cn } from '../lib/utils';

interface ChatContainerProps {
  conversationId: string | null;
  user: any;
  onSelect: (id: string) => void;
}

export function ChatContainer({ conversationId, user, onSelect }: ChatContainerProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!conversationId) {
      setMessages([]);
      return;
    }

    const q = query(
      collection(db, 'conversations', conversationId, 'messages'),
      orderBy('timestamp', 'asc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const msgs = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data({ serverTimestamps: 'estimate' })
      })) as Message[];
      setMessages(msgs);
      setTimeout(() => scrollToBottom(), 100);
    }, (err) => {
      console.error("Firestore error:", err);
      setError("Failed to load messages. Please try again.");
    });

    return unsubscribe;
  }, [conversationId]);

  const scrollToBottom = () => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleSend = async (e?: React.FormEvent, directMessage?: string) => {
    e?.preventDefault();
    const text = (directMessage || inputValue).trim();
    if (!text || isTyping) return;

    setInputValue('');
    setError(null);
    let currentConvId = conversationId;

    try {
      // 1. Create conversation if it doesn't exist
      if (!currentConvId) {
        const convRef = doc(collection(db, 'conversations'));
        currentConvId = convRef.id;
        await setDoc(convRef, {
          title: text.slice(0, 40) + (text.length > 40 ? '...' : ''),
          userId: user.uid,
          lastMessage: text,
          updatedAt: serverTimestamp(),
        });
        onSelect(currentConvId);
      }

      // 2. Add user message
      await addDoc(collection(db, 'conversations', currentConvId, 'messages'), {
        text,
        sender: 'user',
        timestamp: serverTimestamp(),
        conversationId: currentConvId
      });

      // 3. Update conversation last message
      await updateDoc(doc(db, 'conversations', currentConvId), {
        lastMessage: text,
        updatedAt: serverTimestamp()
      });

      // 4. Get AI response
      setIsTyping(true);
      
      const history = messages.map(m => ({
        role: m.sender === 'user' ? 'user' as const : 'model' as const,
        parts: [{ text: m.text }]
      }));

      const aiResponse = await chatWithAI(text, history);

      // 5. Add AI message
      await addDoc(collection(db, 'conversations', currentConvId, 'messages'), {
        text: aiResponse,
        sender: 'ai',
        timestamp: serverTimestamp(),
        conversationId: currentConvId
      });

      // 6. Update conversation last message again
      await updateDoc(doc(db, 'conversations', currentConvId), {
        lastMessage: aiResponse,
        updatedAt: serverTimestamp()
      });

    } catch (err: any) {
      console.error("Chat error:", err);
      setError("Something went wrong. Please check your connection.");
    } finally {
      setIsTyping(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#fdfdfd] overflow-hidden">
      <div 
        ref={scrollRef}
        className="flex-1 w-full overflow-y-auto scroll-smooth" 
        id="chat-messages-area"
      >
        <div className="max-w-3xl mx-auto px-4 py-8 space-y-8 min-h-full flex flex-col">
          {messages.length === 0 && !conversationId && (
            <div className="flex flex-col items-center justify-center py-24 text-center">
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="bg-primary/5 p-12 rounded-full mb-8 relative"
              >
                 <Bot className="w-16 h-16 text-primary" />
                 <Sparkles className="w-6 h-6 text-yellow-500 absolute -top-2 -right-2 animate-pulse" />
              </motion.div>
              <h3 className="text-2xl font-bold text-slate-800 mb-2">Welcome to AI Chat Architect</h3>
              <p className="text-slate-500 max-w-sm">
                I'm your intelligent companion. Ask me anything, explore ideas, or just say hello!
              </p>
              <div className="mt-8 flex flex-wrap justify-center gap-2 max-w-lg">
                {['Write a short story', 'Explain quantum physics', 'Code a React button', 'Healthy recipe ideas'].map(suggestion => (
                   <Button 
                    key={suggestion} 
                    variant="outline" 
                    size="sm" 
                    className="rounded-full bg-white hover:bg-slate-50 border-slate-200"
                    onClick={() => handleSend(undefined, suggestion)}
                   >
                     {suggestion}
                   </Button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg, idx) => (
            <motion.div
              key={msg.id || idx}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={cn(
                "flex items-start gap-4",
                msg.sender === 'user' ? "flex-row-reverse" : ""
              )}
            >
              <div className={cn(
                "w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 shadow-sm",
                msg.sender === 'user' ? "bg-primary text-white" : "bg-white border border-slate-100 text-slate-600"
              )}>
                {msg.sender === 'user' ? <UserIcon className="w-5 h-5" /> : <Bot className="w-5 h-5" />}
              </div>
              <div className="flex flex-col gap-1 max-w-[85%]">
                <div className={cn(
                  "rounded-2xl px-6 py-4 shadow-sm text-sm leading-relaxed",
                  msg.sender === 'user' 
                    ? "bg-primary text-white rounded-tr-none" 
                    : "bg-white border border-slate-100 text-slate-700 rounded-tl-none"
                )}>
                  <div className="prose prose-slate prose-sm max-w-none dark:prose-invert">
                    <ReactMarkdown>{msg.text}</ReactMarkdown>
                  </div>
                </div>
                <span className={cn(
                  "text-[10px] text-slate-400 px-2",
                  msg.sender === 'user' ? "text-right" : "text-left"
                )}>
                  {msg.timestamp ? (
                    (msg.timestamp.toDate ? msg.timestamp.toDate() : new Date(msg.timestamp))
                    .toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                  ) : 'Sending...'}
                </span>
              </div>
            </motion.div>
          ))}

          {isTyping && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex items-start gap-4"
            >
              <div className="w-10 h-10 rounded-xl bg-white border border-slate-100 flex items-center justify-center shadow-sm">
                <Bot className="w-5 h-5 text-primary" />
              </div>
              <div className="bg-white border border-slate-100 rounded-2xl rounded-tl-none px-6 py-4 shadow-sm flex gap-1 items-center">
                <motion.div animate={{ scale: [1, 1.2, 1] }} transition={{ repeat: Infinity, duration: 0.6 }} className="w-1.5 h-1.5 bg-primary/40 rounded-full" />
                <motion.div animate={{ scale: [1, 1.2, 1] }} transition={{ repeat: Infinity, duration: 0.6, delay: 0.2 }} className="w-1.5 h-1.5 bg-primary/40 rounded-full" />
                <motion.div animate={{ scale: [1, 1.2, 1] }} transition={{ repeat: Infinity, duration: 0.6, delay: 0.4 }} className="w-1.5 h-1.5 bg-primary/40 rounded-full" />
              </div>
            </motion.div>
          )}

          {error && (
            <div className="flex justify-center">
              <div className="bg-red-50 text-red-600 px-4 py-2 rounded-lg flex items-center gap-2 text-sm border border-red-100">
                <AlertCircle className="w-4 h-4" />
                {error}
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      <div className="p-4 bg-white/80 backdrop-blur-md border-t border-slate-100">
        <div className="max-w-3xl mx-auto flex gap-2 relative">
          <Input
            placeholder="Type your message..."
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            disabled={isTyping}
            className="flex-1 bg-slate-50 border-none rounded-2xl h-14 pl-6 pr-14 focus:ring-2 focus:ring-primary/20 transition-all text-base placeholder:text-slate-400"
          />
          <Button 
            onClick={() => handleSend()} 
            disabled={!inputValue.trim() || isTyping}
            className="absolute right-2 top-2 h-10 w-10 p-0 rounded-xl shadow-md transition-all active:scale-95"
          >
            <Send className="w-5 h-5" />
          </Button>
        </div>
        <p className="text-[10px] text-center text-slate-400 mt-3 flex items-center justify-center gap-1">
          <Sparkles className="w-3 h-3" />
          Powered by Gemini 3 Flash
        </p>
      </div>
    </div>
  );
}
