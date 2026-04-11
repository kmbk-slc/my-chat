'use client';
import { useState, useEffect, useRef } from 'react';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://usrdvhkgcnvcuqjvwetd.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_ixVVmyGpp43FnReNcLhwlw_pPTYf6Ii';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

export default function ChatApp() {
  const [messages, setMessages] = useState<{ id: number, content: string, sender_id: string, sender_name: string, created_at: string, image_url?: string }[]>([]);
  const [input, setInput] = useState('');
  const [myName, setMyName] = useState('');
  const [myId, setMyId] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // 新着通知判定用の「前回の件数」
  const lastMsgCountRef = useRef(0);

  useEffect(() => {
    // Service Worker登録
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(err => console.error(err));
    }

    const savedName = localStorage.getItem('chat_user_name');
    const savedId = localStorage.getItem('chat_user_id');
    if (savedName) setMyName(savedName);
    if (savedId) setMyId(savedId);
    else {
      const newId = Math.random().toString(36).substring(7);
      setMyId(newId);
      localStorage.setItem('chat_user_id', newId);
    }
    if (!savedName) setShowSettings(true);
  }, []);

  // 1秒おきの自動更新
  useEffect(() => {
    fetchMessages();
    const interval = setInterval(() => {
      fetchMessages();
    }, 1000);
    return () => clearInterval(interval);
  }, [myId, myName]);

  const fetchMessages = async () => {
    const { data } = await supabase.from('messages').select('*').order('id', { ascending: true });
    
    if (data) {
      // --- 通知ロジック ---
      // 1. メッセージが増えていて、かつ初回読み込みじゃない場合
      if (data.length > lastMsgCountRef.current && lastMsgCountRef.current !== 0) {
        const newMsg = data[data.length - 1];
        // 2. 送信者が自分じゃない場合のみ通知
        if (newMsg.sender_id !== myId) {
          sendBrowserNotification(newMsg.sender_name, newMsg.content);
        }
      }
      lastMsgCountRef.current = data.length;
      setMessages(data);
    }
  };

  // ブラウザ通知を出す関数
  const sendBrowserNotification = (name: string, content: string) => {
    if (!("Notification" in window)) return;

    if (Notification.permission === "granted") {
      new Notification(`${name}さんからのメッセージ`, {
        body: content || "画像が届きました",
        icon: "https://supabase.com/dashboard/img/supabase-logo.png",
      });
    }
  };

  // 通知許可のリクエスト（Windows/iPhone共通）
  const requestNotification = async () => {
    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      alert('通知OK！テスト通知を飛ばします。');
      new Notification("テスト通知", { body: "通知が届くようになったぞ！" });
    } else {
      alert(`通知がブロックされています（現在の状態: ${permission}）。ブラウザのURL横の鍵マークから許可してくれ！`);
    }
  };

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages]);

  const handleSend = async (imgUrl?: string) => {
    if (!input.trim() && !imgUrl) return;
    const msg = { content: input, sender_id: myId, sender_name: myName, image_url: imgUrl };
    const { error } = await supabase.from('messages').insert([msg]);
    if (!error) {
      setInput('');
      fetchMessages();
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    const fileName = `${Math.random()}.${file.name.split('.').pop()}`;
    const { error: uploadError } = await supabase.storage.from('chat-images').upload(fileName, file);
    if (uploadError) { alert('アップロード失敗'); setIsUploading(false); return; }
    const { data: { publicUrl } } = supabase.storage.from('chat-images').getPublicUrl(fileName);
    await handleSend(publicUrl);
    setIsUploading(false);
  };

  if (showSettings) {
    return (
      <div style={{ backgroundColor: '#fff', minHeight: '100vh', padding: '40px 20px', display: 'flex', flexDirection: 'column', alignItems: 'center', color: '#000', fontFamily: 'sans-serif' }}>
        <h2 style={{ marginBottom: '30px' }}>設定</h2>
        <div style={{ width: '100%', maxWidth: '350px', backgroundColor: '#f9f9f9', padding: '20px', borderRadius: '15px', marginBottom: '25px', border: '1px solid #eee' }}>
          <p style={{ fontSize: '14px', marginBottom: '10px' }}>通知をオン</p>
          <button onClick={requestNotification} style={{ width: '100%', padding: '12px', backgroundColor: '#34C759', color: '#fff', border: 'none', borderRadius: '10px', fontWeight: 'bold' }}>通知をテスト・有効化</button>
        </div>
        <input value={myName} onChange={(e) => setMyName(e.target.value)} placeholder="名前" style={{ width: '100%', maxWidth: '350px', padding: '15px', backgroundColor: '#f0f0f0', borderRadius: '12px', border: '1px solid #ddd', marginBottom: '20px' }} />
        <button onClick={() => { if(myName.trim()){localStorage.setItem('chat_user_name', myName); setShowSettings(false);}}} style={{ width: '100%', maxWidth: '350px', padding: '15px', backgroundColor: '#4A90E2', color: '#fff', border: 'none', borderRadius: '12px', fontWeight: 'bold' }}>保存して開始</button>
      </div>
    );
  }

  return (
    <div style={{ position: 'fixed', inset: 0, backgroundColor: '#f0f2f5', display: 'flex', justifyContent: 'center', color: '#000', fontFamily: 'sans-serif' }}>
      <div style={{ width: '100%', maxWidth: '500px', backgroundColor: '#fff', display: 'flex', flexDirection: 'column', height: '100%', boxShadow: '0 0 20px rgba(0,0,0,0.05)' }}>
        <div style={{ padding: '10px 15px', borderBottom: '1px solid #eee', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button onClick={() => setShowSettings(true)}>設定</button>
          <span style={{ fontSize: '14px', fontWeight: 'bold' }}>{myName}</span>
          <button onClick={async () => { if(confirm('全消去？')) await supabase.from('messages').delete().neq('id', 0); fetchMessages(); }} style={{ color: '#ff4d4f', fontSize: '10px', border: '1px solid #ff4d4f', padding: '2px 5px', borderRadius: '4px' }}>全削除</button>
        </div>
        <div ref={scrollRef} style={{ flex: 1, overflowY: 'auto', padding: '15px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {messages.map((m) => {
            const isMine = m.sender_id === myId;
            return (
              <div key={m.id} style={{ alignSelf: isMine ? 'flex-end' : 'flex-start', maxWidth: '85%' }}>
                {!isMine && <div style={{ fontSize: '11px', color: '#888', marginBottom: '3px' }}>{m.sender_name}</div>}
                <div style={{ display: 'flex', alignItems: 'flex-end', gap: '5px', flexDirection: isMine ? 'row-reverse' : 'row' }}>
                  <div style={{ backgroundColor: isMine ? '#4A90E2' : '#f0f0f0', padding: '10px 14px', borderRadius: '18px', color: isMine ? '#fff' : '#000' }}>
                    {m.image_url && <img src={m.image_url} style={{ maxWidth: '100%', borderRadius: '10px', display: 'block', marginBottom: m.content ? '8px' : '0' }} />}
                    {m.content && <div style={{ fontSize: '15px', wordBreak: 'break-all' }}>{m.content}</div>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        <div style={{ padding: '10px', display: 'flex', gap: '8px', borderTop: '1px solid #eee', paddingBottom: 'calc(10px + env(safe-area-inset-bottom))' }}>
          <button onClick={() => fileInputRef.current?.click()} style={{ fontSize: '24px', color: '#4A90E2' }}>＋</button>
          <input type="file" ref={fileInputRef} onChange={handleImageUpload} accept="image/*" style={{ display: 'none' }} />
          <input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if(e.key === 'Enter' && !e.nativeEvent.isComposing) handleSend(); }} style={{ flex: 1, padding: '12px 18px', borderRadius: '25px', border: '1px solid #ddd', backgroundColor: '#f8f9fa' }} placeholder="入力" />
          <button onClick={() => handleSend()} style={{ backgroundColor: '#4A90E2', color: '#fff', borderRadius: '50%', width: '40px', height: '40px' }}>▲</button>
        </div>
      </div>
    </div>
  );
}