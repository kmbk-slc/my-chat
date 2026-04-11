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
  const [showSettings, setShowSettings] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // 1. 通知の許可を求める
  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'default') {
        Notification.requestPermission();
      }
    }

    const savedName = localStorage.getItem('chat_user_name');
    const savedId = localStorage.getItem('chat_user_id');
    if (savedName) setMyName(savedName);
    if (savedId) {
      setMyId(savedId);
    } else {
      const newId = Math.random().toString(36).substring(7);
      setMyId(newId);
      localStorage.setItem('chat_user_id', newId);
    }
    if (!savedName) setShowSettings(true);
  }, []);

  // 2. リアルタイム監視 & 通知実行
  useEffect(() => {
    fetchMessages();
    const channel = supabase
      .channel('realtime_messages')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (payload) => {
        const newMessage = payload.new as any;
        
        // 自分のメッセージじゃなければ通知を出す
        if (newMessage.sender_id !== myId) {
          sendNotification(newMessage.sender_name, newMessage.content);
        }
        fetchMessages();
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [myId]);

  // 通知を送る関数
  const sendNotification = (user: string, text: string) => {
    if (typeof window !== 'undefined' && Notification.permission === 'granted') {
      new Notification(`新着メッセージ: ${user}`, {
        body: text,
        icon: '/favicon.ico' // アイコンがあれば表示される
      });
    }
  };

  const fetchMessages = async () => {
    const { data, error } = await supabase.from('messages').select('*').order('id', { ascending: true });
    if (error) setErrorMsg('読み込み失敗');
    else if (data) setMessages(data);
  };

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages]);

  const handleRegister = () => {
    if (!myName.trim()) return;
    localStorage.setItem('chat_user_name', myName);
    setShowSettings(false);
  };

  const handleSend = async () => {
    if (!input.trim()) return;
    const msg = { content: input, sender_id: myId, sender_name: myName };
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

  if (showSettings) {
    return (
      <div style={{ backgroundColor: '#ffffff', height: '100vh', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', fontFamily: 'sans-serif', color: '#000000' }}>
        <h2 style={{ color: '#000000', marginBottom: '20px' }}>ニックネーム設定</h2>
        <input value={myName} onChange={(e) => setMyName(e.target.value)} placeholder="新しい名前を入力" style={{ padding: '15px', border: '1px solid #ddd', borderRadius: '12px', fontSize: '18px', width: '250px', outline: 'none', backgroundColor: '#f8f9fa', color: '#000000' }} />
        <button onClick={handleRegister} style={{ marginTop: '20px', padding: '12px 60px', backgroundColor: '#4A90E2', color: '#ffffff', border: 'none', borderRadius: '12px', fontWeight: 'bold', cursor: 'pointer' }}>保存して戻る</button>
      </div>
    );
  }

  return (
    <div style={{ position: 'fixed', inset: 0, backgroundColor: '#f0f2f5', display: 'flex', justifyContent: 'center', fontFamily: 'sans-serif' }}>
      <div style={{ width: '100%', maxWidth: '500px', backgroundColor: '#ffffff', display: 'flex', flexDirection: 'column', height: '100%', boxShadow: '0 0 15px rgba(0,0,0,0.1)' }}>
        
        <div style={{ padding: '12px 15px', borderBottom: '1px solid #eee', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#ffffff' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button onClick={() => setShowSettings(true)} style={{ background: 'none', border: 'none', fontSize: '18px', cursor: 'pointer' }}>⚙️</button>
            <span style={{ fontSize: '11px', fontWeight: 'bold', color: '#666666' }}>{myName}</span>
          </div>
          <button onClick={clearMessages} style={{ color: '#ff4d4f', border: '1px solid #ff4d4f', background: 'none', borderRadius: '4px', fontSize: '10px', padding: '2px 8px', cursor: 'pointer' }}>CLEAR ALL</button>
        </div>

        <div ref={scrollRef} style={{ flex: 1, overflowY: 'auto', padding: '20px', display: 'flex', flexDirection: 'column', gap: '15px', scrollBehavior: 'smooth', backgroundColor: '#ffffff' }}>
          {messages.map((m) => {
            const isMine = m.sender_id === myId;
            return (
              <div key={m.id} style={{ alignSelf: isMine ? 'flex-end' : 'flex-start', maxWidth: '85%' }}>
                <div style={{ fontSize: '10px', color: '#999999', marginBottom: '2px', textAlign: isMine ? 'right' : 'left' }}>
                  {m.sender_name}
                </div>
                <div style={{ backgroundColor: isMine ? '#4A90E2' : '#f0f0f0', padding: '10px 14px', borderRadius: '18px', borderBottomRightRadius: isMine ? '2px' : '18px', borderBottomLeftRadius: isMine ? '18px' : '2px', color: isMine ? '#ffffff' : '#000000', fontSize: '15px' }}>
                  {m.content}
                </div>
              </div>
            );
          })}
        </div>

        <div style={{ padding: '15px', borderTop: '1px solid #eee', display: 'flex', gap: '10px', paddingBottom: 'calc(15px + env(safe-area-inset-bottom))', backgroundColor: '#ffffff' }}>
          <input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleSend()} style={{ flex: 1, padding: '12px 18px', borderRadius: '24px', border: '1px solid #ddd', backgroundColor: '#f8f9fa', color: '#000000', outline: 'none', fontSize: '16px' }} placeholder="Aa" />
          <button onClick={handleSend} style={{ backgroundColor: '#4A90E2', color: '#ffffff', border: 'none', borderRadius: '50%', width: '44px', height: '44px', display: 'flex', justifyContent: 'center', alignItems: 'center', cursor: 'pointer' }}>▲</button>
        </div>
      </div>
    </div>
  );
}