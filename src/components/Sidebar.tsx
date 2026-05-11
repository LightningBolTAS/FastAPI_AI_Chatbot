import { useState, useEffect } from 'react';
import { db } from '../lib/firebase';
import { collection, query, where, orderBy, onSnapshot, deleteDoc, doc } from 'firebase/firestore';
import { Conversation } from '../types';
import { Button } from './ui/button';
import { MessageSquare, Trash2, User, LogOut, Search } from 'lucide-react';
import { cn } from '../lib/utils';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from './ui/dropdown-menu';

interface SidebarProps {
  activeId: string | null;
  onSelect: (id: string) => void;
  user: any;
  onLogout: () => void;
}

export function Sidebar({ activeId, onSelect, user, onLogout }: SidebarProps) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, 'conversations'),
      where('userId', '==', user.uid),
      orderBy('updatedAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const convs = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data({ serverTimestamps: 'estimate' })
      })) as Conversation[];
      setConversations(convs);
    });

    return unsubscribe;
  }, [user]);

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    try {
      await deleteDoc(doc(db, 'conversations', id));
      if (activeId === id) onSelect('');
    } catch (error) {
      console.error("Error deleting conversation:", error);
    }
  };

  const filteredConversations = conversations.filter(c => 
    c.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.lastMessage?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="flex flex-col h-full bg-white">
      <div className="p-4 border-b border-slate-100 space-y-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
            <MessageSquare className="w-5 h-5 text-white" />
          </div>
          <h1 className="font-bold text-lg text-slate-900">ChatArchitect</h1>
        </div>
        
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search chats..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-50 border-none rounded-lg py-2 pl-10 pr-4 text-sm focus:ring-2 focus:ring-primary/20 transition-all outline-none"
          />
        </div>
      </div>

      <div className="flex-1 px-2 py-2 overflow-y-auto" id="sidebar-scroll-area">
        <div className="space-y-1">
          {filteredConversations.map((conv) => (
            <div
              key={conv.id}
              role="button"
              tabIndex={0}
              onClick={() => onSelect(conv.id)}
              onKeyDown={(e) => e.key === 'Enter' && onSelect(conv.id)}
              className={cn(
                "w-full text-left p-3 rounded-xl transition-all group relative border border-transparent cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-primary/20",
                activeId === conv.id 
                  ? "bg-primary/5 border-primary/10" 
                  : "hover:bg-slate-50"
              )}
            >
              <div className="flex justify-between items-start mb-1">
                <span className={cn(
                  "font-medium truncate pr-6",
                  activeId === conv.id ? "text-primary" : "text-slate-700"
                )}>
                  {conv.title || 'Untitled Chat'}
                </span>
                <span className="text-[10px] text-slate-400 flex-shrink-0 mt-1">
                  {conv.updatedAt ? (
                    (() => {
                      const date = conv.updatedAt.toDate ? conv.updatedAt.toDate() : new Date(conv.updatedAt);
                      const now = new Date();
                      const isToday = date.toDateString() === now.toDateString();
                      return isToday 
                        ? date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                        : date.toLocaleDateString([], { month: 'short', day: 'numeric' });
                    })()
                  ) : 'Just now'}
                </span>
              </div>
              <p className="text-xs text-slate-500 truncate">
                {conv.lastMessage || 'No messages yet'}
              </p>
              
              <button
                onClick={(e) => handleDelete(e, conv.id)}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-lg opacity-0 group-hover:opacity-100 hover:bg-red-50 hover:text-red-500 transition-all text-slate-400 z-10"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
          
          {filteredConversations.length === 0 && (
            <div className="text-center py-12 px-4">
              <div className="bg-slate-50 rounded-full w-12 h-12 flex items-center justify-center mx-auto mb-3">
                <Search className="w-6 h-6 text-slate-300" />
              </div>
              <p className="text-sm text-slate-400">No conversations found</p>
            </div>
          )}
        </div>
      </div>

      <div className="p-4 border-t border-slate-100 mt-auto bg-white/50 backdrop-blur-sm">
        <DropdownMenu>
          <DropdownMenuTrigger>
            <div className="w-full flex items-center gap-3 p-2 rounded-xl h-14 hover:bg-slate-50 transition-all group cursor-pointer">
              <Avatar className="w-10 h-10 border-2 border-primary/10 group-hover:border-primary/20 transition-all">
                <AvatarImage src={user.photoURL} />
                <AvatarFallback className="bg-primary/10 text-primary font-bold">
                  {user.displayName?.[0] || user.email?.[0]?.toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 text-left min-w-0">
                <p className="text-sm font-semibold text-slate-900 truncate">
                  {user.displayName || 'User'}
                </p>
                <p className="text-xs text-slate-500 truncate">{user.email}</p>
              </div>
            </div>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 p-2 rounded-xl">
            <DropdownMenuItem onClick={onLogout} className="text-red-500 focus:text-red-500 focus:bg-red-50 rounded-lg h-10 gap-2 cursor-pointer">
              <LogOut className="w-4 h-4" />
              Sign Out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
