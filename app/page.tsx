'use client';
import { useState, useEffect, useRef } from 'react';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://usrdvhkgcnvcuqjvwetd.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_ixVVmyGpp43FnReNcLhwlw_pPTYf6Ii';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  realtime: { params: { eventsPerSecond: 10 } }
});

export default function ChatApp() {
  const [messages, setMessages] = useState<{ id: number, content: string, sender_id: string, sender_name: string }[]>([]);
  const [input, setInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [myName, setMyName] = useState('');
  const [myId, setMyId] = useState('');
  const [isRegistered, setIsRegistered] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // 1. 起動時に保存されたユーザー情報を読み込む
  useEffect(() => {
    const savedName = localStorage.getItem('chat_user_name');
    const savedId = localStorage.getItem('chat_user_id');

    if (savedName && savedId) {
      setMyName(savedName);
      setMyId(savedId);
      setIsRegistered(true);
    } else {
      // IDがなければ新規発行
      const newId = Math.random().toString(36).substring(7);
      setMyId(newId);
      localStorage.setItem('chat_user_id', newId);
    }
  }, []);

  // 2. メッセージ取得と購読
  useEffect(() => {
    if (isRegistered) {
      fetchMessages();
      const channel = supabase
        .channel('realtime_messages')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, () => {
          fetchMessages();
        })
        .subscribe();
      return () => { supabase.removeChannel(channel); };
    }
  }, [isRegistered]);

  const fetchMessages = async () => {
    const { data, error } = await supabase.from('messages').select('*').order('id', { ascending: true });
    if (error) setErrorMsg('読み込み失敗: ' + error.message);
    else if (data) setMessages(data);
  };

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages]);

  // 名前を保存する処理
  const handleRegister = () => {
    if (!myName.trim()) return;
    localStorage.setItem('chat_user_name', myName);
    setIsRegistered(true);
  };

  const handleSend = async () => {
    if (!input.trim()) return;
    const msg = { content: input, sender_id: myId, sender_name: myName };
    setErrorMsg('');
    const { error } = await supabase.from('messages').insert([msg]);
    if (error) setErrorMsg('送信失敗');
    else setInput('');
  };

  const clearMessages = async () => {
    if (confirm('全削除する？')) {
      await supabase.from('messages').delete().neq('id', 0);
      setMessages([]);
    }
  };

  // --- 名前設定画面 ---
  if (!isRegistered) {
    return (
      <div style={{ backgroundColor: '#fff', height: '100vh', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', fontFamily: 'sans-serif' }}>
        <h2 style={{ color: '#333', marginBottom: '20px' }}>ニックネームを入力</h2>
        <input 
          value={myName} 
          onChange={(e) => setMyName(e.target.value)} 
          placeholder="名前を入力してね" 
          style={{ padding: '15px', border: '1px solid #ddd', borderRadius: '12px', fontSize: '18px', width: '250px', outline: 'none' }} 
        />
        <button onClick={handleRegister} style={{ marginTop: '20px', padding: '12px 60px', backgroundColor: '#4A90E2', color: '#fff', border: 'none', borderRadius: '12px', fontWeight: 'bold' }}>START</button>
      </div>
    );
  }

  // --- チャット画面 ---
  return (
    <div style={{ position: 'fixed', inset: 0, backgroundColor: '#f0f2f5', display: 'flex', justifyContent: 'center', fontFamily: 'sans-serif' }}>
      <div style={{ width: '100%', maxWidth: '500px', backgroundColor: '#fff', display: 'flex', flexDirection: 'column', height: '100%', boxShadow: '0 0 15px rgba(0,0,0,0.1)' }}>
        
        <div style={{ padding: '12px 15px', borderBottom: '1px solid #eee', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '11px', fontWeight: 'bold', color: '#aaa' }}>USER: {myName}</span>
          <button onClick={clearMessages} style={{ color: '#ff4d4f', border: '1px solid #ff4d4f', background: 'none', borderRadius: '4px', fontSize: '10px', padding: '2px 8px' }}>CLEAR ALL</button>
        </div>

        <div ref={scrollRef} style={{ flex: 1, overflowY: 'auto', padding: '20px', display: 'flex', flexDirection: 'column', gap: '15px' }}>
          {messages.map((m) => {
            const isMine = m.sender_id === myId;
            return (
              <div key={m.id} style={{ alignSelf: isMine ? 'flex-end' : 'flex-start', maxWidth: '85%' }}>
                {/* 名前を表示 */}
                <div style={{ fontSize: '10px', color: '#888', marginBottom: '4px', marginLeft: isMine ? '0' : '5px', textAlign: isMine ? 'right' : 'left' }}>
                  {m.sender_name || '名無しさん'}
                </div>
                <div style={{ backgroundColor: isMine ? '#4A90E2' : '#f0f0f0', padding: '10px 14px', borderRadius: '18px', borderBottomRightRadius: isMine ? '2px' : '18px', borderBottomLeftRadius: isMine ? '18px' : '2px', color: isMine ? '#fff' : '#333', fontSize: '15px' }}>
                  {m.content}
                </div>
              </div>
            );
          })}
        </div>

        <div style={{ padding: '15px', borderTop: '1px solid #eee', display: 'flex', gap: '10px', paddingBottom: 'calc(15px + env(safe-area-inset-bottom))' }}>
          <input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleSend()} style={{ flex: 1, padding: '12px 18px', borderRadius: '24px', border: '1px solid #ddd', backgroundColor: '#f8f9fa', outline: 'none' }} placeholder="Aa" />
          <button onClick={handleSend} style={{ backgroundColor: '#4A90E2', color: '#fff', border: 'none', borderRadius: '50%', width: '44px', height: '44px' }}>▲</button>
        </div>
      </div>
    </div>
  );
}