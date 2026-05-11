import { useState, useEffect } from 'react';
import { auth, signInWithGoogle } from './lib/firebase';
import { onAuthStateChanged, User, signOut } from 'firebase/auth';
import { Button } from './components/ui/button';
import { LogIn, MessageSquare, Plus, Menu } from 'lucide-react';
import { ChatContainer } from './components/ChatContainer';
import { Sidebar } from './components/Sidebar';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUser(user);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-[#f8f9fa]">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
          className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full"
        />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-[#f8f9fa] p-4 text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full space-y-8 bg-white p-8 rounded-2xl shadow-sm border border-slate-200"
        >
          <div className="flex justify-center">
            <div className="bg-primary/10 p-4 rounded-full">
              <MessageSquare className="w-12 h-12 text-primary" />
            </div>
          </div>
          <div className="space-y-2">
            <h1 className="text-3xl font-bold tracking-tight text-slate-900">AI Chat Architect</h1>
            <p className="text-slate-500">Sign in to start your intelligent conversation journey.</p>
          </div>
          <Button onClick={signInWithGoogle} className="w-full h-12 text-lg font-medium" id="google-signin-btn">
            <LogIn className="w-5 h-5 mr-2" />
            Continue with Google
          </Button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-white overflow-hidden font-sans">
      <AnimatePresence mode="wait">
        {isSidebarOpen && (
          <motion.div
            initial={{ x: -400, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -400, opacity: 0 }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="w-80 border-r border-slate-200 h-full flex-shrink-0 z-20 bg-white"
          >
            <Sidebar 
              activeId={activeConversationId} 
              onSelect={setActiveConversationId} 
              user={user}
              onLogout={() => signOut(auth)}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <main className="flex-1 flex flex-col min-w-0 relative h-full bg-slate-50">
        <header className="h-16 border-b border-slate-200 flex items-center px-4 justify-between bg-white z-10 shrink-0">
          <div className="flex items-center gap-3">
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className="text-slate-500 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </Button>
            <h2 className="font-semibold text-slate-900 hidden sm:block">AI Chat Companion</h2>
          </div>
          
          <Button 
            variant="default" 
            size="sm" 
            onClick={() => setActiveConversationId(null)}
            className="rounded-lg gap-2 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            New Chat
          </Button>
        </header>

        <div className="flex-1 overflow-hidden relative">
           <ChatContainer conversationId={activeConversationId} user={user} onSelect={setActiveConversationId} />
        </div>
      </main>
    </div>
  );
}
