/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Users, 
  Send, 
  MessageSquare, 
  Settings, 
  Info, 
  LogOut, 
  CheckCircle, 
  AlertCircle, 
  Image as ImageIcon, 
  Video, 
  FileText,
  Clock,
  ChevronRight,
  ShieldAlert,
  Loader2,
  Trash2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from './lib/utils';

// --- Types ---
interface Group {
  id: string;
  title: string;
  type: string;
  added_at: string;
  is_active: number;
}

interface Broadcast {
  id: number;
  message: string;
  media_type: string;
  sent_at: string;
  status: string;
}

interface Stats {
  groups: number;
  recentBroadcasts: Broadcast[];
}

// --- Components ---

function StatCard({ icon: Icon, label, value, color }: { icon: any, label: string, value: string | number, color: string }) {
  return (
    <div className="glass-card p-6 flex items-center gap-4">
      <div className={cn("p-3 rounded-xl", color)}>
        <Icon className="w-6 h-6" />
      </div>
      <div>
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <p className="text-2xl font-bold">{value}</p>
      </div>
    </div>
  );
}

export default function App() {
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [stats, setStats] = useState<Stats | null>(null);
  const [groups, setGroups] = useState<Group[]>([]);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'groups' | 'logs'>('dashboard');

  // Broadcast Form
  const [message, setMessage] = useState('');
  const [mediaType, setMediaType] = useState<'text' | 'photo' | 'video' | 'document'>('text');
  const [file, setFile] = useState<File | null>(null);
  const [isBroadcasting, setIsBroadcasting] = useState(false);

  useEffect(() => {
    if (token) {
      fetchData();
    }
  }, [token]);

  const fetchData = async () => {
    try {
      const headers = { 'Authorization': `Bearer ${token}` };
      const [statsRes, groupsRes] = await Promise.all([
        fetch('/api/stats', { headers }),
        fetch('/api/groups', { headers })
      ]);
      
      if (!statsRes.ok || !groupsRes.ok) throw new Error('Session expired');
      
      const statsData = await statsRes.json();
      const groupsData = await groupsRes.json();
      
      setStats(statsData);
      setGroups(groupsData);
    } catch (e) {
      handleLogout();
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password })
      });
      const data = await res.json();
      if (data.token) {
        localStorage.setItem('token', data.token);
        setToken(data.token);
      } else {
        setError(data.error);
      }
    } catch (err) {
      setError('Connection failed');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    setToken(null);
    setStats(null);
  };

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message && mediaType === 'text') return;
    
    setIsBroadcasting(true);
    const formData = new FormData();
    formData.append('message', message);
    formData.append('type', mediaType);
    if (file) formData.append('media', file);

    try {
      const res = await fetch('/api/broadcast', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData
      });
      if (res.ok) {
        setMessage('');
        setFile(null);
        setMediaType('text');
        fetchData();
        alert('Broadcast started! Check logs for progress.');
      }
    } catch (e) {
      alert('Broadcast failed');
    } finally {
      setIsBroadcasting(false);
    }
  };

  const deleteGroup = async (id: string) => {
      if (!confirm('Are you sure you want to remove this group from history?')) return;
      try {
          await fetch(`/api/groups/${id}`, {
              method: 'DELETE',
              headers: { 'Authorization': `Bearer ${token}` }
          });
          fetchData();
      } catch (e) {
          alert('Delete failed');
      }
  };

  if (!token) {
    return (
      <div className="min-h-screen flex items-center justify-center gradient-bg p-4">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card max-w-md w-full p-8 space-y-8"
        >
          <div className="text-center">
            <div className="inline-flex p-4 rounded-3xl bg-blue-50 text-blue-600 mb-4">
              <Send className="w-8 h-8" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight">TeleBroadcast</h1>
            <p className="text-slate-500 mt-2">Manage your Telegram announcement network</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Admin Password</label>
              <input 
                type="password" 
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500 transition-all outline-none"
                placeholder="••••••••"
                required
              />
            </div>
            {error && (
              <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 text-red-600 text-sm">
                <AlertCircle className="w-4 h-4" />
                {error}
              </div>
            )}
            <button 
              type="submit"
              disabled={loading}
              className="w-full bg-slate-900 text-white py-3 rounded-xl font-medium hover:bg-slate-800 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Enter Dashboard'}
            </button>
          </form>

          <p className="text-center text-xs text-slate-400">
            Powered by TeleBroadcast v1.0
          </p>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Sidebar */}
      <aside className="w-64 border-r border-slate-200 bg-white hidden lg:flex flex-col">
        <div className="p-6">
          <div className="flex items-center gap-2 text-blue-600 font-bold text-xl mb-8">
            <Send className="w-6 h-6" />
            <span>TeleBroadcast</span>
          </div>
          
          <nav className="space-y-1">
            {[
              { id: 'dashboard', icon: MessageSquare, label: 'Broadcast' },
              { id: 'groups', icon: Users, label: 'Groups' },
              { id: 'logs', icon: Clock, label: 'Recent Logs' },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id as any)}
                className={cn(
                  "w-full flex items-center gap-3 px-4 py-2 rounded-xl text-sm font-medium transition-all",
                  activeTab === item.id ? "bg-blue-50 text-blue-600" : "text-slate-600 hover:bg-slate-50"
                )}
              >
                <item.icon className="w-5 h-5" />
                {item.label}
              </button>
            ))}
          </nav>
        </div>

        <div className="mt-auto p-4 border-t border-slate-100">
          <button 
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-2 rounded-xl text-sm font-medium text-red-600 hover:bg-red-50 transition-all"
          >
            <LogOut className="w-5 h-5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-8 overflow-y-auto">
        <header className="flex justify-between items-end mb-8">
          <div>
            <h2 className="text-3xl font-bold tracking-tight">
              {activeTab === 'dashboard' ? 'New Broadcast' : activeTab === 'groups' ? 'Connected Groups' : 'History'}
            </h2>
            <p className="text-slate-500 mt-1">
              {activeTab === 'dashboard' ? 'Draft your announcement for the network' : 'Monitor and manage automatic discoveries'}
            </p>
          </div>
          
          <div className="flex items-center gap-4 lg:hidden">
             <button onClick={handleLogout} className="p-2 text-red-600 hover:bg-red-50 rounded-lg">
                <LogOut className="w-6 h-6" />
             </button>
          </div>
        </header>

        {activeTab === 'dashboard' && (
          <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-500">
            {/* Quick Stats */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <StatCard 
                icon={Users} 
                label="Active Groups" 
                value={stats?.groups || 0} 
                color="bg-blue-50 text-blue-600"
              />
              <StatCard 
                icon={Send} 
                label="Total Broadcasts" 
                value={stats?.recentBroadcasts.length || 0} 
                color="bg-green-50 text-green-600"
              />
               <StatCard 
                icon={ShieldAlert} 
                label="System Status" 
                value="Online" 
                color="bg-purple-50 text-purple-600"
              />
            </div>

            {/* Broadcast Form */}
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
              <div className="xl:col-span-2">
                <div className="glass-card p-8">
                  <form onSubmit={handleBroadcast} className="space-y-6">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">Message Content</label>
                      <textarea 
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        className="w-full h-40 px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500 transition-all outline-none resize-none"
                        placeholder="Type your announcement here..."
                        required={mediaType === 'text'}
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">Attachment Type</label>
                        <div className="grid grid-cols-4 gap-2">
                          {[
                            { id: 'text', icon: MessageSquare },
                            { id: 'photo', icon: ImageIcon },
                            { id: 'video', icon: Video },
                            { id: 'document', icon: FileText }
                          ].map(t => (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => setMediaType(t.id as any)}
                              className={cn(
                                "flex flex-col items-center justify-center p-3 rounded-xl border transition-all",
                                mediaType === t.id ? "bg-blue-50 border-blue-200 text-blue-600" : "bg-slate-50 border-transparent text-slate-400 hover:bg-slate-100"
                              )}
                            >
                              <t.icon className="w-5 h-5 mb-1" />
                              <span className="text-[10px] capitalize">{t.id}</span>
                            </button>
                          ))}
                        </div>
                      </div>

                      {mediaType !== 'text' && (
                        <div>
                          <label className="block text-sm font-medium text-slate-700 mb-2">Select File</label>
                          <label className="flex items-center justify-center w-full h-[76px] px-4 rounded-xl border border-dashed border-slate-300 hover:border-blue-400 cursor-pointer transition-colors bg-slate-50">
                            <input 
                              type="file" 
                              className="hidden" 
                              onChange={(e) => setFile(e.target.files?.[0] || null)}
                              accept={
                                mediaType === 'photo' ? 'image/*' : 
                                mediaType === 'video' ? 'video/*' : '*'
                              }
                            />
                            {file ? (
                              <span className="text-sm font-medium text-blue-600 truncate px-4">{file.name}</span>
                            ) : (
                              <div className="flex flex-col items-center">
                                <Loader2 className="w-4 h-4 text-slate-400 mb-1" />
                                <span className="text-xs text-slate-500">Upload {mediaType}</span>
                              </div>
                            )}
                          </label>
                        </div>
                      )}
                    </div>

                    <button 
                      type="submit"
                      disabled={isBroadcasting || (stats?.groups === 0)}
                      className="w-full bg-blue-600 text-white py-4 rounded-xl font-bold hover:bg-blue-700 transition-all shadow-lg shadow-blue-200 flex items-center justify-center gap-3 active:scale-[0.98]"
                    >
                      {isBroadcasting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
                      Send to {stats?.groups} Connected Groups
                    </button>
                  </form>
                </div>
              </div>

              <div className="space-y-6">
                <div className="glass-card p-6">
                  <h3 className="font-bold mb-4 flex items-center gap-2">
                    <Info className="w-4 h-4 text-blue-500" />
                    How it works
                  </h3>
                  <ul className="space-y-3 text-sm text-slate-600">
                    <li className="flex gap-2">
                      <div className="w-1.5 h-1.5 rounded-full bg-blue-400 mt-1.5" />
                      Add the bot to your Telegram group or channel.
                    </li>
                    <li className="flex gap-2">
                      <div className="w-1.5 h-1.5 rounded-full bg-blue-400 mt-1.5" />
                      The system automatically detects the Chat ID.
                    </li>
                    <li className="flex gap-2">
                      <div className="w-1.5 h-1.5 rounded-full bg-blue-400 mt-1.5" />
                      Use this dashboard to blast content to all IDs at once.
                    </li>
                  </ul>
                </div>

                <div className="glass-card p-6 overflow-hidden">
                   <h3 className="font-bold mb-4">Recent Activity</h3>
                   <div className="space-y-4">
                     {stats?.recentBroadcasts.map(b => (
                       <div key={b.id} className="flex gap-3 text-sm">
                         <div className="p-2 rounded-lg bg- slate-50">
                           <MessageSquare className="w-4 h-4 text-slate-400" />
                         </div>
                         <div className="flex-1 min-w-0">
                           <p className="truncate font-medium text-slate-700">{b.message || '(Media Only)'}</p>
                           <p className="text-xs text-slate-400">{new Date(b.sent_at).toLocaleString()}</p>
                         </div>
                       </div>
                     ))}
                   </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'groups' && (
          <div className="glass-card overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-500">
            <table className="w-full text-left">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Group Name</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Chat ID</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Type</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {groups.map(group => (
                  <tr key={group.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-4 font-medium">{group.title}</td>
                    <td className="px-6 py-4 font-mono text-xs text-slate-500">{group.id}</td>
                    <td className="px-6 py-4 capitalize">{group.type}</td>
                    <td className="px-6 py-4">
                      <span className={cn(
                        "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium",
                        group.is_active ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
                      )}>
                        <div className={cn("w-1.5 h-1.5 rounded-full", group.is_active ? "bg-green-500" : "bg-red-500")} />
                        {group.is_active ? 'Active' : 'Unreachable'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                       <button 
                        onClick={() => deleteGroup(group.id)}
                        className="p-2 text-slate-400 hover:text-red-600 transition-colors"
                       >
                         <Trash2 className="w-4 h-4" />
                       </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {groups.length === 0 && (
              <div className="p-12 text-center text-slate-400">
                <Users className="w-12 h-12 mx-auto mb-4 opacity-20" />
                <p>No groups detected yet. Add your bot to a group to begin.</p>
              </div>
            )}
          </div>
        )}

        {activeTab === 'logs' && (
          <div className="glass-card p-6 text-center py-20 text-slate-400 animate-in fade-in slide-in-from-bottom-2 duration-500">
            <Clock className="w-12 h-12 mx-auto mb-4 opacity-20" />
            <p>Detailed delivery logs coming soon.</p>
          </div>
        )}
      </main>
    </div>
  );
}
