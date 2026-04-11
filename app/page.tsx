'use client';
import { useState, useEffect, useRef } from 'react';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://usrdvhkgcnvcuqjvwetd.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_ixVVmyGpp43FnReNcLhwlw_pPTYf6Ii';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  realtime: { params: { eventsPerSecond: 10 } }
});

export default function ChatApp() {
  const [messages, setMessages] = useState<{ id: number, content: string, sender_id: string, sender_name: string, created_at: string, image_url?: string }[]>([]);
  const [input, setInput] = useState('');
  const [myName, setMyName] = useState('');
  const [myId, setMyId] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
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

  useEffect(() => {
    fetchMessages();
    const channel = supabase
      .channel('realtime_messages')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, (payload) => {
        if (payload.eventType === 'INSERT') {
          const newMessage = payload.new as any;
          if (newMessage.sender_id !== myId) {
            if (typeof window !== 'undefined' && Notification.permission === 'granted') {
              new Notification(`新着: ${newMessage.sender_name}`, { body: newMessage.content || '画像が届きました' });
            }
          }
        }
        fetchMessages();
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [myId]);

  const fetchMessages = async () => {
    const { data } = await supabase.from('messages').select('*').order('id', { ascending: true });
    if (data) setMessages(data);
  };

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages]);

  // メッセージ送信
  const handleSend = async (imgUrl?: string) => {
    if (!input.trim() && !imgUrl) return;
    const msg = { content: input, sender_id: myId, sender_name: myName, image_url: imgUrl };
    await supabase.from('messages').insert([msg]);
    setInput('');
  };

  // 画像アップロード処理
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    const fileExt = file.name.split('.').pop();
    const fileName = `${Math.random()}.${fileExt}`;
    const filePath = `${fileName}`;

    // Storageにアップロード
    const { error: uploadError } = await supabase.storage
      .from('chat-images')
      .upload(filePath, file);

    if (uploadError) {
      alert('アップロード失敗');
      setIsUploading(false);
      return;
    }

    // 公開URLを取得
    const { data: { publicUrl } } = supabase.storage
      .from('chat-images')
      .getPublicUrl(filePath);

    // メッセージとして送信
    await handleSend(publicUrl);
    setIsUploading(false);
  };

  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' });
  };

  if (showSettings) {
    return (
      <div style={{ backgroundColor: '#fff', height: '100vh', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', color: '#000' }}>
        <h2>設定</h2>
        <input value={myName} onChange={(e) => setMyName(e.target.value)} style={{ padding: '15px', backgroundColor: '#f0f0f0', color: '#000', borderRadius: '12px', border: '1px solid #ddd', fontSize: '18px' }} />
        <button onClick={() => { if(myName.trim()){localStorage.setItem('chat_user_name', myName); setShowSettings(false);} }} style={{ marginTop: '20px', padding: '12px 40px', backgroundColor: '#4A90E2', color: '#fff', border: 'none', borderRadius: '12px', fontWeight: 'bold' }}>保存</button>
      </div>
    );
  }

  return (
    <div style={{ position: 'fixed', inset: 0, backgroundColor: '#f0f2f5', display: 'flex', justifyContent: 'center', color: '#000' }}>
      <div style={{ width: '100%', maxWidth: '500px', backgroundColor: '#fff', display: 'flex', flexDirection: 'column', height: '100%', boxShadow: '0 0 10px rgba(0,0,0,0.1)' }}>
        
        <div style={{ padding: '10px 15px', borderBottom: '1px solid #eee', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff' }}>
          <button onClick={() => setShowSettings(true)} style={{ background: 'none', border: 'none', fontSize: '20px', cursor: 'pointer' }}>⚙️</button>
          <span style={{ fontSize: '12px', fontWeight: 'bold', color: '#888' }}>{myName}</span>
          <button onClick={async () => { if(confirm('全削除？')) await supabase.from('messages').delete().neq('id', 0); }} style={{ color: '#ff4d4f', fontSize: '10px', background: 'none', border: '1px solid #ff4d4f', padding: '2px 5px', borderRadius: '4px' }}>CLEAR</button>
        </div>

        <div ref={scrollRef} style={{ flex: 1, overflowY: 'auto', padding: '15px', display: 'flex', flexDirection: 'column', gap: '12px', backgroundColor: '#fff' }}>
          {messages.map((m) => {
            const isMine = m.sender_id === myId;
            return (
              <div key={m.id} style={{ alignSelf: isMine ? 'flex-end' : 'flex-start', maxWidth: '80%' }}>
                <div style={{ fontSize: '10px', color: '#999', textAlign: isMine ? 'right' : 'left', marginBottom: '2px' }}>{m.sender_name}</div>
                <div style={{ display: 'flex', alignItems: 'flex-end', gap: '5px', flexDirection: isMine ? 'row-reverse' : 'row' }}>
                  <div style={{ backgroundColor: isMine ? '#4A90E2' : '#f0f0f0', padding: '10px', borderRadius: '15px', color: isMine ? '#fff' : '#000' }}>
                    {m.image_url && (
                      <img src={m.image_url} alt="sent" style={{ maxWidth: '100%', borderRadius: '10px', marginBottom: m.content ? '8px' : '0', display: 'block' }} />
                    )}
                    {m.content && <div style={{ fontSize: '15px', wordBreak: 'break-all' }}>{m.content}</div>}
                  </div>
                  <div style={{ fontSize: '9px', color: '#bbb', minWidth: '35px' }}>{formatTime(m.created_at)}</div>
                </div>
              </div>
            );
          })}
          {isUploading && <div style={{ alignSelf: 'flex-end', fontSize: '10px', color: '#888' }}>画像を送信中...</div>}
        </div>

        <div style={{ padding: '10px', display: 'flex', gap: '8px', borderTop: '1px solid #eee', alignItems: 'center', backgroundColor: '#fff', paddingBottom: 'calc(10px + env(safe-area-inset-bottom))' }}>
          <button onClick={() => fileInputRef.current?.click()} style={{ background: 'none', border: 'none', fontSize: '24px', cursor: 'pointer', color: '#4A90E2' }}>＋</button>
          <input type="file" ref={fileInputRef} onChange={handleImageUpload} accept="image/*" style={{ display: 'none' }} />
          
          <input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleSend()} style={{ flex: 1, padding: '10px 15px', borderRadius: '20px', border: '1px solid #ddd', backgroundColor: '#f8f9fa', color: '#000', outline: 'none' }} placeholder="メッセージ" />
          <button onClick={() => handleSend()} style={{ backgroundColor: '#4A90E2', color: '#fff', border: 'none', borderRadius: '50%', width: '38px', height: '38px', cursor: 'pointer' }}>▲</button>
        </div>
      </div>
    </div>
  );
}