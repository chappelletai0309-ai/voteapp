// @ts-nocheck
import React, { useState, useEffect } from 'react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell, Legend 
} from 'recharts';
import { Plus, Vote, Send, Lock, MessageSquare, Trash2, X } from 'lucide-react';

// Firebase 相關引用
import { initializeApp } from 'firebase/app';
import { 
  getFirestore, collection, doc, updateDoc, deleteDoc, 
  onSnapshot, increment, addDoc, writeBatch
} from 'firebase/firestore';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'firebase/auth';

// 無印風低飽和度大地色系
const COLORS = ['#8F8576', '#B0A89A', '#C5C0B6', '#9E9C96', '#797B76', '#A19586', '#C7B9A9'];

// 初始化 Firebase
const firebaseConfig = {
  apiKey: "AIzaSyCEzBpvasEwIVR2lHZPavMsbEhiiT4BPxc",
  authDomain: "myvoteapp-f853d.firebaseapp.com",
  projectId: "myvoteapp-f853d",
  storageBucket: "myvoteapp-f853d.firebasestorage.app",
  messagingSenderId: "183849989032",
  appId: "1:183849989032:web:cf280f949ab437432b639d",
  measurementId: "G-8RWNC094F1"
};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId = "my-custom-vote-app";

const App = () => {
  const [user, setUser] = useState(null);
  const [options, setOptions] = useState([]);
  const [danmakus, setDanmakus] = useState([]);
  const [commentInput, setCommentInput] = useState('');
  
  const [modalMode, setModalMode] = useState(null); 
  const [targetId, setTargetId] = useState(null);
  const [newOptionName, setNewOptionName] = useState(''); 
  const [passwordInput, setPasswordInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // 1. 處理身份驗證 (已清理，保證 Vercel 能看懂)
  useEffect(() => {
    const initAuth = async () => {
      try {
        await signInAnonymously(auth);
      } catch (error) {
        console.error("登入失敗:", error);
      }
    };
    initAuth();
    const unsubscribe = onAuthStateChanged(auth, setUser);
    return () => unsubscribe();
  }, []);

  // 2. 監聽投票選項資料
  useEffect(() => {
    if (!user) return;
    const optionsRef = collection(db, 'artifacts', appId, 'public', 'data', 'options');
    const unsubscribe = onSnapshot(optionsRef, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setOptions(data);
    }, (err) => console.error("Options fetch error:", err));
    return () => unsubscribe();
  }, [user]);

  // 3. 監聽彈幕資料
  useEffect(() => {
    if (!user) return;
    const danmakuRef = collection(db, 'artifacts', appId, 'public', 'data', 'danmakus');
    const unsubscribe = onSnapshot(danmakuRef, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      const now = Date.now();
      const recentDanmakus = data.filter(d => now - d.createdAt < 30000); 
      setDanmakus(recentDanmakus);
    }, (err) => console.error("Danmaku fetch error:", err));
    return () => unsubscribe();
  }, [user]);

  // 處理投票
  const handleVote = async (id) => {
    if (!user) return;
    const docRef = doc(db, 'artifacts', appId, 'public', 'data', 'options', id);
    await updateDoc(docRef, { votes: increment(1) });
  };

  // 處理發送彈幕
  const handleSendDanmaku = async (e) => {
    e.preventDefault();
    if (!commentInput.trim() || !user) return;

    const newDanmaku = {
      text: commentInput,
      top: Math.floor(Math.random() * 70) + 10,
      duration: Math.random() * 8 + 8, 
      createdAt: Date.now()
    };

    setCommentInput('');
    await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'danmakus'), newDanmaku);
  };

  // 處理新增/刪除邏輯
  const handleAdminAction = async () => {
    if (passwordInput !== '0000') {
      setErrorMsg('密碼不正確。');
      return;
    }

    if (modalMode === 'add') {
      const names = newOptionName.split('\n').map(n => n.trim()).filter(n => n);
      
      if (names.length === 0) {
        setErrorMsg('請輸入至少一個選項。');
        return;
      }

      const batch = writeBatch(db);
      names.forEach(name => {
        const newRef = doc(collection(db, 'artifacts', appId, 'public', 'data', 'options'));
        batch.set(newRef, {
          name: name,
          votes: 0,
          createdAt: Date.now()
        });
      });
      await batch.commit();

    } else if (modalMode === 'delete' && targetId) {
      await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'options', targetId));
    }

    closeModal();
  };

  const closeModal = () => {
    setModalMode(null);
    setTargetId(null);
    setNewOptionName('');
    setPasswordInput('');
    setErrorMsg('');
  };

  return (
    <div className="min-h-screen bg-[#F9F8F6] text-[#4A443F] font-sans overflow-hidden flex flex-col relative tracking-wide selection:bg-[#EBE8E3]">
      
      {/* 彈幕顯示區 */}
      <div className="relative h-40 bg-[#F2F0EB] border-b border-[#EBE8E3] overflow-hidden w-full shrink-0 relative z-10">
        <div className="absolute inset-0 flex items-center justify-center opacity-10 pointer-events-none">
          <p className="text-3xl font-light tracking-[0.5em] text-[#4A443F]">live comments</p>
        </div>
        {danmakus.map(d => (
          <div
            key={d.id}
            className="absolute whitespace-nowrap text-lg text-[#5A544F] font-light tracking-widest animate-danmaku pointer-events-none drop-shadow-sm"
            style={{
              top: `${d.top}%`,
              animationDuration: `${d.duration}s`
            }}
          >
            {d.text}
          </div>
        ))}
      </div>

      {/* 主要內容區 */}
      <div className="flex-1 flex flex-col md:flex-row p-6 md:p-10 gap-8 overflow-y-auto max-w-7xl mx-auto w-full">
        
        {/* 左側：投票控制面板 */}
        <div className="w-full md:w-5/12 flex flex-col gap-8">
          
          <div className="bg-white p-8 border border-[#EBE8E3] rounded-sm shadow-[0_2px_10px_rgba(0,0,0,0.02)] relative">
            
            <div className="flex justify-between items-center mb-8 pb-4 border-b border-[#F2F0EB]">
              <h2 className="text-xl font-medium flex items-center gap-3 text-[#5A544F]">
                <Vote className="text-[#8F8576]" size={22} strokeWidth={1.5} /> 
                參與投票
              </h2>
              <button 
                onClick={() => setModalMode('add')}
                className="text-[#8F8576] hover:text-[#4A443F] transition-colors p-2 hover:bg-[#F9F8F6] rounded-full"
                title="新增選項"
              >
                <Plus size={20} strokeWidth={1.5} />
              </button>
            </div>

            <div className="space-y-3">
              {options.length === 0 && <p className="text-[#A19586] font-light text-center py-8 text-sm">目前尚無選項</p>}
              {options.map((opt) => (
                <div key={opt.id} className="group relative flex items-center gap-2">
                  <button
                    onClick={() => handleVote(opt.id)}
                    className="flex-1 flex items-center justify-between p-4 bg-[#FCFBF9] hover:bg-[#F2F0EB] border border-[#EBE8E3] rounded-sm transition-all duration-300 text-left"
                  >
                    <span className="font-light text-base text-[#4A443F]">{opt.name}</span>
                    <span className="text-[#8F8576] font-medium text-sm">
                      {opt.votes} <span className="text-xs font-light">票</span>
                    </span>
                  </button>
                  <button 
                    onClick={() => { setTargetId(opt.id); setModalMode('delete'); }}
                    className="p-3 text-[#C5C0B6] hover:text-[#A19586] opacity-0 group-hover:opacity-100 transition-opacity"
                    title="刪除"
                  >
                    <Trash2 size={18} strokeWidth={1.5} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* 留言輸入區 */}
          <div className="bg-white p-8 border border-[#EBE8E3] rounded-sm shadow-[0_2px_10px_rgba(0,0,0,0.02)] relative">
            <h3 className="text-lg font-medium mb-6 flex items-center gap-3 text-[#5A544F] pb-4 border-b border-[#F2F0EB]">
              <MessageSquare size={20} strokeWidth={1.5} className="text-[#8F8576]" /> 
              留言分享
            </h3>
            <form onSubmit={handleSendDanmaku} className="flex gap-3">
              <input
                type="text"
                value={commentInput}
                onChange={(e) => setCommentInput(e.target.value)}
                placeholder="輸入文字..."
                className="flex-1 border border-[#EBE8E3] bg-[#FCFBF9] rounded-sm px-4 py-2.5 focus:outline-none focus:border-[#B0A89A] font-light text-sm transition-colors"
              />
              <button 
                type="submit"
                className="bg-[#8F8576] hover:bg-[#797B76] text-white px-5 py-2.5 rounded-sm transition-colors flex items-center justify-center"
              >
                <Send size={18} strokeWidth={1.5} />
              </button>
            </form>
          </div>
        </div>

        {/* 右側：統計數據顯示 */}
        <div className="w-full md:w-7/12 flex flex-col gap-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 h-full">
            
            {/* 圓餅圖 */}
            <div className="bg-white p-8 border border-[#EBE8E3] rounded-sm shadow-[0_2px_10px_rgba(0,0,0,0.02)] flex flex-col min-h-[350px]">
              <h3 className="text-center text-sm font-medium mb-6 text-[#8F8576] tracking-widest uppercase">比例</h3>
              <div className="flex-1 font-light text-xs">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={options}
                      dataKey="votes"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={60} 
                      outerRadius={80}
                      label={({ name, percent }) => `${name} ${((percent || 0) * 100).toFixed(0)}%`}
                      stroke="#fff"
                      strokeWidth={2}
                    >
                      {options.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#fff', border: '1px solid #EBE8E3', borderRadius: '4px', boxShadow: '0 4px 12px rgba(0,0,0,0.05)', color: '#4A443F', fontSize: '12px' }} 
                      itemStyle={{ color: '#5A544F' }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px', color: '#5A544F', paddingTop: '20px' }} iconType="circle" />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 長條圖 */}
            <div className="bg-white p-8 border border-[#EBE8E3] rounded-sm shadow-[0_2px_10px_rgba(0,0,0,0.02)] flex flex-col min-h-[350px]">
              <h3 className="text-center text-sm font-medium mb-6 text-[#8F8576] tracking-widest uppercase">票數</h3>
              <div className="flex-1 font-light text-xs">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={options} margin={{ top: 20, right: 30, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F2F0EB" vertical={false} />
                    <XAxis dataKey="name" stroke="#A19586" tick={{ fill: '#8F8576' }} axisLine={{ stroke: '#EBE8E3' }} tickLine={false} />
                    <YAxis stroke="#A19586" tick={{ fill: '#8F8576' }} axisLine={false} tickLine={false} />
                    <Tooltip 
                      cursor={{ fill: '#FCFBF9' }}
                      contentStyle={{ backgroundColor: '#fff', border: '1px solid #EBE8E3', borderRadius: '4px', boxShadow: '0 4px 12px rgba(0,0,0,0.05)', color: '#4A443F', fontSize: '12px' }}
                    />
                    <Bar dataKey="votes" radius={[2, 2, 0, 0]} maxBarSize={40}>
                      {options.map((entry, index) => (
                        <Cell key={`cell-bar-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

          </div>
        </div>
      </div>

      {/* 管理者驗證彈窗 */}
      {modalMode && (
        <div className="fixed inset-0 bg-[#F9F8F6]/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white w-full max-w-md p-10 border border-[#EBE8E3] shadow-lg rounded-sm relative">
            <button 
              onClick={closeModal} 
              className="absolute top-6 right-6 text-[#A19586] hover:text-[#4A443F] transition-colors"
            >
              <X size={20} strokeWidth={1.5} />
            </button>
            
            <h2 className="text-xl font-medium mb-8 flex items-center gap-3 text-[#5A544F]">
              <Lock className="text-[#8F8576]" size={20} strokeWidth={1.5} /> 
              {modalMode === 'add' ? '新增選項' : '確認刪除'}
            </h2>
            
            <div className="space-y-6">
              {modalMode === 'add' && (
                <div>
                  <label className="block text-sm font-medium text-[#797B76] mb-3 flex justify-between items-end">
                    選項名稱
                    <span className="text-xs font-light text-[#A19586]">支援多行輸入</span>
                  </label>
                  <textarea
                    rows={4}
                    value={newOptionName}
                    onChange={(e) => setNewOptionName(e.target.value)}
                    className="w-full bg-[#FCFBF9] border border-[#EBE8E3] rounded-sm px-4 py-3 focus:border-[#B0A89A] outline-none font-light text-sm resize-none transition-colors"
                    placeholder="輸入選項名稱..."
                  />
                </div>
              )}
              
              <div>
                <label className="block text-sm font-medium text-[#797B76] mb-3">管理員密碼</label>
                <input
                  type="password"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  className="w-full bg-[#FCFBF9] border border-[#EBE8E3] rounded-sm px-4 py-3 focus:border-[#B0A89A] outline-none font-light text-sm transition-colors"
                  placeholder="請輸入密碼"
                />
              </div>

              {errorMsg && (
                <div className="text-[#A15858] text-sm font-light mt-2">
                  {errorMsg}
                </div>
              )}

              <div className="flex gap-4 pt-4">
                <button 
                  onClick={handleAdminAction}
                  className={`w-full py-3 rounded-sm font-medium text-sm text-white transition-colors ${
                    modalMode === 'delete' ? 'bg-[#A15858] hover:bg-[#8F4A4A]' : 'bg-[#8F8576] hover:bg-[#797B76]'
                  }`}
                >
                  {modalMode === 'add' ? '確認新增' : '確認刪除'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CSS 動畫 */}
      <style>{`
        @keyframes danmaku-move {
          from { left: 100%; transform: translateX(0); }
          to { left: 0; transform: translateX(-100%); }
        }
        .animate-danmaku {
          animation-name: danmaku-move;
          animation-timing-function: linear;
          animation-fill-mode: forwards;
        }
      `}</style>
    </div>
  );
};

export default App;