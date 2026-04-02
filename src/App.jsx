/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Plus, 
  Trash2, 
  CheckCircle2, 
  Circle, 
  Sun, 
  Moon, 
  Edit2,
  X,
  Calendar,
  LayoutGrid,
  LogOut,
  Loader2
} from 'lucide-react';
import { supabase } from './supabase';
import Auth from './components/Auth';

const Category = {
  WORK: 'Work',
  STUDY: 'Study',
  PERSONAL: 'Personal',
};

const CATEGORY_LIGHT_COLORS = {
  [Category.WORK]: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
  [Category.STUDY]: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300',
  [Category.PERSONAL]: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
};

export default function App() {
  const [session, setSession] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [theme, setTheme] = useState('dark');
  const [filter, setFilter] = useState('All');
  const [isAdding, setIsAdding] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [newTaskText, setNewTaskText] = useState('');
  const [newTaskCategory, setNewTaskCategory] = useState(Category.PERSONAL);
  const [loading, setLoading] = useState(true);
  const [configError, setConfigError] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState('login');

  // Auth state listener
  useEffect(() => {
    if (!supabase) {
      setConfigError(true);
      setLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    }).catch(err => {
      console.error('Auth session error:', err);
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  // Theme setup
  useEffect(() => {
    if (session) {
      fetchProfile();
    } else {
      const savedTheme = localStorage.getItem('focusflow_theme');
      if (savedTheme) setTheme(savedTheme);
    }
  }, [session]);

  const fetchProfile = async () => {
    const { data, error } = await supabase
      .from('profiles')
      .select('theme')
      .single();
    
    if (error && error.code !== 'PGRST116') {
      console.error('Error fetching profile:', error);
    } else if (data) {
      setTheme(data.theme);
    }
  };

  const updateTheme = async (newTheme) => {
    setTheme(newTheme);
    localStorage.setItem('focusflow_theme', newTheme);
    
    if (session) {
      const { error } = await supabase
        .from('profiles')
        .upsert({ id: session.user.id, theme: newTheme });
      
      if (error) console.error('Error updating theme profile:', error);
    }
  };

  useEffect(() => {
    if (theme === 'dark') document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
  }, [theme]);

  useEffect(() => {
  document.title = "arcFocus";
}, []);

  // Fetch tasks from Supabase
  useEffect(() => {
    if (session) {
      fetchTasks();
    } else {
      setTasks([]);
    }
  }, [session]);

  const fetchTasks = async () => {
    const { data, error } = await supabase
      .from('tasks')
      .select('*')
      .order('created_at', { ascending: false });
    
    if (error) console.error('Error fetching tasks:', error);
    else setTasks(data || []);
  };

  const addTask = async () => {
    if (!newTaskText.trim() || !session) return;
    
    const newTask = {
      user_id: session.user.id,
      text: newTaskText.trim(),
      completed: false,
      category: newTaskCategory,
    };
    
    const { data, error } = await supabase
      .from('tasks')
      .insert([newTask])
      .select();
    
    if (error) {
      console.error('Error adding task:', error);
    } else {
      setTasks([data[0], ...tasks]);
      setNewTaskText('');
      setIsAdding(false);
    }
  };

  const updateTask = async () => {
    if (!editingTask || !newTaskText.trim()) return;
    
    const { data, error } = await supabase
      .from('tasks')
      .update({ text: newTaskText, category: newTaskCategory })
      .eq('id', editingTask.id)
      .select();
    
    if (error) {
      console.error('Error updating task:', error);
    } else {
      setTasks(tasks.map(t => t.id === editingTask.id ? data[0] : t));
      setEditingTask(null);
      setNewTaskText('');
      setIsAdding(false);
    }
  };

  const deleteTask = async (id) => {
    const { error } = await supabase
      .from('tasks')
      .delete()
      .eq('id', id);
    
    if (error) console.error('Error deleting task:', error);
    else setTasks(tasks.filter(t => t.id !== id));
  };

  const toggleComplete = async (task) => {
    const { data, error } = await supabase
      .from('tasks')
      .update({ completed: !task.completed })
      .eq('id', task.id)
      .select();
    
    if (error) {
      console.error('Error toggling task:', error);
    } else {
      setTasks(tasks.map(t => t.id === task.id ? data[0] : t));
    }
  };

  const filteredTasks = useMemo(() => {
    let filtered = filter === 'All' ? [...tasks] : tasks.filter(t => t.category === filter);
    return filtered.sort((a, b) => {
      if (a.completed === b.completed) return new Date(b.created_at) - new Date(a.created_at);
      return a.completed ? 1 : -1;
    });
  }, [tasks, filter]);

  const stats = useMemo(() => {
    const total = tasks.length;
    const completed = tasks.filter(t => t.completed).length;
    const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
    return { total, completed, percent };
  }, [tasks]);

  const openEdit = (task) => {
    setEditingTask(task);
    setNewTaskText(task.text);
    setNewTaskCategory(task.category);
    setIsAdding(true);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-white dark:bg-black flex items-center justify-center">
        <Loader2 className="w-10 h-10 animate-spin text-blue-600" />
      </div>
    );
  }

  if (configError) {
    return (
      <div className="min-h-screen bg-white dark:bg-black flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 bg-red-100 dark:bg-red-900/20 rounded-2xl flex items-center justify-center mb-6">
          <X className="text-red-600 w-8 h-8" />
        </div>
        <h1 className="text-2xl font-bold mb-2">Supabase Not Configured</h1>
        <p className="text-slate-500 dark:text-slate-400 max-w-sm mb-8">
          To use authentication and database features, you need to provide your Supabase URL and Anon Key in the <strong>Settings</strong> menu.
        </p>
        <div className="bg-slate-50 dark:bg-slate-900 p-4 rounded-xl text-left text-sm font-mono mb-8 w-full max-w-md">
          <p className="text-slate-400 mb-2">// Required Variables:</p>
          <p className="text-blue-600 dark:text-blue-400">VITE_SUPABASE_URL</p>
          <p className="text-blue-600 dark:text-blue-400">VITE_SUPABASE_ANON_KEY</p>
        </div>
        <p className="text-sm text-slate-400 italic">
          Check the README.md for local setup instructions.
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white dark:bg-black text-slate-900 dark:text-slate-100 transition-colors duration-300 font-sans selection:bg-blue-200 dark:selection:bg-blue-800">
      {/* Header */}
      <header className="sticky top-0 z-20 bg-white/80 dark:bg-black/80 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 py-4 sm:px-6">
        <div className="max-w-2xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-500/20">
              <CheckCircle2 className="text-white w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">arcFocus</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <button 
              onClick={() => updateTheme(theme === 'light' ? 'dark' : 'light')}
              className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label="Toggle theme"
            >
              {theme === 'light' ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
            </button>
            {session ? (
              <button 
                onClick={handleLogout}
                className="p-2 rounded-full hover:bg-red-50 dark:hover:bg-red-900/20 text-slate-400 hover:text-red-500 transition-colors"
                aria-label="Logout"
              >
                <LogOut className="w-5 h-5" />
              </button>
            ) : (
              <div className="flex items-center gap-2 ml-2">
                <button 
                  onClick={() => { setAuthMode('login'); setAuthModalOpen(true); }}
                  className="text-sm font-bold text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors px-2 py-1"
                >
                  Log In
                </button>
                <button 
                  onClick={() => { setAuthMode('signup'); setAuthModalOpen(true); }}
                  className="text-sm font-bold bg-blue-600 text-white px-4 py-2 rounded-xl shadow-lg shadow-blue-600/20 hover:bg-blue-700 transition-all active:scale-95"
                >
                  Register
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-8 pb-32">
        {/* Stats Card */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white dark:bg-black rounded-3xl p-6 shadow-sm border border-slate-200 dark:border-slate-800 mb-8 relative overflow-hidden"
        >
          {!session && (
            <div className="absolute inset-0 bg-white/60 dark:bg-black/60 backdrop-blur-[2px] z-10 flex items-center justify-center p-6 text-center">
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white mb-1">Track your progress</p>
                <button 
                  onClick={() => { setAuthMode('login'); setAuthModalOpen(true); }}
                  className="text-xs text-blue-600 dark:text-blue-400 font-bold hover:underline"
                >
                  Log in to see stats
                </button>
              </div>
            </div>
          )}
          <div className="flex justify-between items-end mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Your Progress</h2>
              <p className="text-3xl font-bold mt-1">{stats.percent}% <span className="text-lg font-medium text-slate-400">Done</span></p>
            </div>
            <div className="text-right">
              <p className="text-sm font-medium text-slate-600 dark:text-slate-300">{stats.completed} / {stats.total} Tasks</p>
            </div>
          </div>
          <div className="h-3 w-full bg-slate-100 dark:bg-slate-900 rounded-full overflow-hidden">
            <motion.div 
              initial={{ width: 0 }}
              animate={{ width: `${stats.percent}%` }}
              transition={{ duration: 1, ease: "easeOut" }}
              className="h-full bg-blue-600 rounded-full shadow-[0_0_12px_rgba(37,99,235,0.4)]"
            />
          </div>
        </motion.div>

        {/* Filters */}
        <div className="flex items-center gap-2 mb-6 overflow-x-auto pb-2 no-scrollbar">
          {(['All', ...Object.values(Category)]).map((cat) => (
            <button
              key={cat}
              onClick={() => setFilter(cat)}
              className={`px-4 py-2 rounded-full text-sm font-medium transition-all whitespace-nowrap ${
                filter === cat 
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-md' 
                  : 'bg-white dark:bg-black text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Task List */}
        <div className="space-y-3">
          <AnimatePresence mode="popLayout">
            {!session ? (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="py-20 text-center bg-slate-50 dark:bg-slate-900/30 rounded-3xl border-2 border-dashed border-slate-200 dark:border-slate-800"
              >
                <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-blue-100 dark:bg-blue-900/30 mb-4">
                  <CheckCircle2 className="w-8 h-8 text-blue-600 dark:text-blue-400" />
                </div>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Your tasks await</h3>
                <p className="text-slate-500 dark:text-slate-400 max-w-xs mx-auto mt-2 mb-6 px-4">
                  Log in to create tasks, organize your day, and sync across all your devices.
                </p>
                <button 
                  onClick={() => { setAuthMode('signup'); setAuthModalOpen(true); }}
                  className="px-6 py-3 bg-blue-600 text-white rounded-2xl font-bold shadow-lg shadow-blue-600/20 hover:bg-blue-700 transition-all active:scale-95"
                >
                  Get Started for Free
                </button>
              </motion.div>
            ) : filteredTasks.length === 0 ? (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="py-20 text-center"
              >
                <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-slate-100 dark:bg-slate-800 mb-4">
                  <LayoutGrid className="w-8 h-8 text-slate-400" />
                </div>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">No tasks found</h3>
                <p className="text-slate-500 dark:text-slate-400">Time to relax or add a new goal!</p>
              </motion.div>
            ) : (
              filteredTasks.map((task) => (
                <TaskItem 
                  key={task.id} 
                  task={task} 
                  onToggle={() => toggleComplete(task)}
                  onDelete={() => deleteTask(task.id)}
                  onEdit={() => openEdit(task)}
                />
              ))
            )}
          </AnimatePresence>
        </div>
      </main>

      {/* FAB */}
      {session && (
        <button 
          onClick={() => {
            setEditingTask(null);
            setNewTaskText('');
            setIsAdding(true);
          }}
          className="fixed bottom-8 right-8 w-14 h-14 bg-blue-600 text-white rounded-2xl shadow-xl shadow-blue-600/30 flex items-center justify-center hover:scale-110 active:scale-95 transition-transform z-30"
          aria-label="Add task"
        >
          <Plus className="w-8 h-8" />
        </button>
      )}

      {/* Auth Modal */}
      <AnimatePresence>
        {authModalOpen && (
          <Auth 
            initialMode={authMode} 
            onClose={() => setAuthModalOpen(false)} 
            onAuthSuccess={() => {
              setAuthModalOpen(false);
              fetchTasks();
            }}
          />
        )}
      </AnimatePresence>

      {/* Add/Edit Modal */}
      <AnimatePresence>
        {isAdding && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsAdding(false)}
              className="fixed inset-0 bg-slate-950/40 backdrop-blur-sm z-40"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="fixed inset-x-4 bottom-8 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 sm:top-1/2 sm:-translate-y-1/2 sm:w-full sm:max-w-md bg-white dark:bg-black rounded-3xl p-6 shadow-2xl z-50 border border-slate-200 dark:border-slate-800"
            >
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-bold">{editingTask ? 'Edit Task' : 'New Task'}</h2>
                <button onClick={() => setIsAdding(false)} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-900 rounded-full">
                  <X className="w-5 h-5 text-slate-500" />
                </button>
              </div>

              <div className="space-y-6">
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2 block">What needs to be done?</label>
                  <input 
                    autoFocus
                    type="text" 
                    value={newTaskText}
                    onChange={(e) => setNewTaskText(e.target.value)}
                    placeholder="e.g. Buy groceries"
                    class="w-full bg-slate-50 dark:bg-slate-800/50 border-none rounded-2xl pl-12 pr-4 py-4 focus:ring-2 focus:ring-blue-500 transition-all outline-none placeholder-gray-400"
                    onKeyDown={(e) => e.key === 'Enter' && (editingTask ? updateTask() : addTask())}
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3 block">Category</label>
                  <div className="grid grid-cols-3 gap-2">
                    {Object.values(Category).map((cat) => (
                      <button
                        key={cat}
                        onClick={() => setNewTaskCategory(cat)}
                        className={`py-2 px-1 rounded-xl text-xs font-bold transition-all border-2 ${
                          newTaskCategory === cat 
                            ? `border-blue-500 bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400` 
                            : 'border-transparent bg-slate-50 dark:bg-slate-800/50 text-slate-500'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                <button 
                  onClick={editingTask ? updateTask : addTask}
                  disabled={!newTaskText.trim()}
                  className="w-full py-4 bg-blue-600 text-white rounded-2xl font-bold text-lg shadow-lg shadow-blue-600/20 hover:bg-blue-700 active:scale-[0.98] transition-all disabled:opacity-50 disabled:pointer-events-none"
                >
                  {editingTask ? 'Save Changes' : 'Create Task'}
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

function TaskItem({ task, onToggle, onDelete, onEdit }) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.2 } }}
      className="relative group"
    >
      {/* Background Action (Delete) */}
      <div className="absolute inset-0 bg-red-500 rounded-2xl flex items-center justify-end px-6">
        <Trash2 className="text-white w-6 h-6" />
      </div>

      <motion.div
        drag="x"
        dragConstraints={{ left: -100, right: 0 }}
        dragElastic={0.1}
        onDragEnd={(_, info) => {
          if (info.offset.x < -80) {
            onDelete();
          }
        }}
        className="relative bg-white dark:bg-black border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex items-center gap-4 shadow-sm hover:shadow-md transition-shadow cursor-grab active:cursor-grabbing"
      >
        <button 
          onClick={(e) => {
            e.stopPropagation();
            onToggle();
          }}
          className={`shrink-0 transition-colors ${task.completed ? 'text-blue-600' : 'text-slate-300 dark:text-slate-600'}`}
        >
          {task.completed ? <CheckCircle2 className="w-6 h-6" /> : <Circle className="w-6 h-6" />}
        </button>

        <div className="flex-1 min-w-0" onClick={onToggle}>
          <p className={`text-base font-medium truncate transition-all ${task.completed ? 'text-slate-400 line-through' : 'text-slate-900 dark:text-slate-100'}`}>
            {task.text}
          </p>
          <div className="flex items-center gap-2 mt-1">
            <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${CATEGORY_LIGHT_COLORS[task.category]}`}>
              {task.category}
            </span>
            <span className="text-[10px] text-slate-400 font-medium flex items-center gap-1">
              <Calendar className="w-3 h-3" />
              {new Date(task.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <button 
            onClick={(e) => {
              e.stopPropagation();
              onEdit();
            }}
            className="p-2 hover:bg-slate-100 dark:hover:bg-slate-900 rounded-full text-slate-400 hover:text-blue-500 transition-colors"
          >
            <Edit2 className="w-4 h-4" />
          </button>
          <button 
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            className="p-2 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-full text-slate-400 hover:text-red-500 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
