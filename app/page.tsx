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

  // 初回起動時のユーザー設定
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

  // 1秒おきに最新データを強制取得（ポーリング）
  useEffect(() => {
    fetchMessages(); // 最初に1回取得

    const interval = setInterval(() => {
      fetchMessages();
    }, 1000); // ここを1000ms（1秒）に設定

    return () => clearInterval(interval); // 画面を閉じたら停止
  }, []);

  // メッセージ取得関数
  const fetchMessages = async () => {
    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .order('id', { ascending: true });
    
    if (data) {
      // 状態を更新（Reactが差分を判断して必要な部分だけ再描画する）
      setMessages(data);
    }
  };

  // メッセージが増えたら一番下までスクロール
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  // 送信処理
  const handleSend = async (imgUrl?: string) => {
    if (!input.trim() && !imgUrl) return;
    const msg = { 
      content: input, 
      sender_id: myId, 
      sender_name: myName, 
      image_url: imgUrl 
    };
    const { error } = await supabase.from('messages').insert([msg]);
    if (!error) {
      setInput('');
      fetchMessages(); // 送信直後にも即座に更新
    }
  };

  // 画像アップロード処理
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    const fileExt = file.name.split('.').pop();
    const fileName = `${Math.random()}.${fileExt}`;
    const filePath = `${fileName}`;

    const { error: uploadError } = await supabase.storage
      .from('chat-images')
      .upload(filePath, file);

    if (uploadError) {
      alert('アップロード失敗。ポリシー設定を再確認してください。');
      setIsUploading(false);
      return;
    }

    const { data: { publicUrl } } = supabase.storage
      .from('chat-images')
      .getPublicUrl(filePath);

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
        <h2 style={{ marginBottom: '20px' }}>名前を決めてね</h2>
        <input 
          value={myName} 
          onChange={(e) => setMyName(e.target.value)} 
          placeholder="なまえ"
          style={{ padding: '15px', backgroundColor: '#f0f0f0', color: '#000', borderRadius: '12px', border: '1px solid #ddd', fontSize: '18px', width: '80%', maxWidth: '300px' }} 
        />
        <button 
          onClick={() => { if(myName.trim()){localStorage.setItem('chat_user_name', myName); setShowSettings(false);} }} 
          style={{ marginTop: '20px', padding: '12px 40px', backgroundColor: '#4A90E2', color: '#fff', border: 'none', borderRadius: '12px', fontWeight: 'bold', fontSize: '16px' }}
        >
          はじめる
        </button>
      </div>
    );
  }

  return (
    <div style={{ position: 'fixed', inset: 0, backgroundColor: '#f0f2f5', display: 'flex', justifyContent: 'center', color: '#000', fontFamily: 'sans-serif' }}>
      <div style={{ width: '100%', maxWidth: '500px', backgroundColor: '#fff', display: 'flex', flexDirection: 'column', height: '100%', boxShadow: '0 0 10px rgba(0,0,0,0.1)' }}>
        
        {/* ヘッダー */}
        <div style={{ padding: '10px 15px', borderBottom: '1px solid #eee', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff' }}>
          <button onClick={() => setShowSettings(true)} style={{ background: 'none', border: 'none', fontSize: '20px' }}>⚙️</button>
          <span style={{ fontSize: '14px', fontWeight: 'bold', color: '#333' }}>{myName}</span>
          <button 
            onClick={async () => { if(confirm('全削除する？')) await supabase.from('messages').delete().neq('id', 0); fetchMessages(); }} 
            style={{ color: '#ff4d4f', fontSize: '10px', background: 'none', border: '1px solid #ff4d4f', padding: '2px 5px', borderRadius: '4px' }}
          >
            CLEAR
          </button>
        </div>

        {/* チャットエリア */}
        <div ref={scrollRef} style={{ flex: 1, overflowY: 'auto', padding: '15px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {messages.map((m) => {
            const isMine = m.sender_id === myId;
            return (
              <div key={m.id} style={{ alignSelf: isMine ? 'flex-end' : 'flex-start', maxWidth: '85%' }}>
                {!isMine && <div style={{ fontSize: '10px', color: '#888', marginLeft: '5px', marginBottom: '2px' }}>{m.sender_name}</div>}
                <div style={{ display: 'flex', alignItems: 'flex-end', gap: '5px', flexDirection: isMine ? 'row-reverse' : 'row' }}>
                  <div style={{ 
                    backgroundColor: isMine ? '#4A90E2' : '#f0f0f0', 
                    padding: '10px', 
                    borderRadius: '18px', 
                    color: isMine ? '#fff' : '#000',
                    boxShadow: '0 1px 2px rgba(0,0,0,0.1)'
                  }}>
                    {m.image_url && (
                      <img 
                        src={m.image_url} 
                        alt="sent" 
                        style={{ maxWidth: '100%', borderRadius: '10px', marginBottom: m.content ? '8px' : '0', display: 'block' }} 
                        onLoad={() => { if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight; }}
                      />
                    )}
                    {m.content && <div style={{ fontSize: '15px', wordBreak: 'break-all', lineHeight: '1.4' }}>{m.content}</div>}
                  </div>
                  <div style={{ fontSize: '9px', color: '#bbb', minWidth: '35px', paddingBottom: '2px' }}>{formatTime(m.created_at)}</div>
                </div>
              </div>
            );
          })}
          {isUploading && <div style={{ alignSelf: 'flex-end', fontSize: '10px', color: '#888' }}>画像を送信中...</div>}
        </div>

        {/* 入力エリア */}
        <div style={{ padding: '10px', display: 'flex', gap: '8px', borderTop: '1px solid #eee', alignItems: 'center', backgroundColor: '#fff', paddingBottom: 'calc(10px + env(safe-area-inset-bottom))' }}>
          <button onClick={() => fileInputRef.current?.click()} style={{ background: 'none', border: 'none', fontSize: '24px', cursor: 'pointer', color: '#4A90E2', padding: '0 5px' }}>＋</button>
          <input type="file" ref={fileInputRef} onChange={handleImageUpload} accept="image/*" style={{ display: 'none' }} />
          
          <input 
            value={input} 
            onChange={(e) => setInput(e.target.value)} 
            onKeyDown={(e) => { if(e.key === 'Enter' && !e.nativeEvent.isComposing) handleSend(); }} 
            style={{ flex: 1, padding: '10px 15px', borderRadius: '25px', border: '1px solid #ddd', backgroundColor: '#f8f9fa', color: '#000', outline: 'none', fontSize: '16px' }} 
            placeholder="メッセージを入力" 
          />
          <button 
            onClick={() => handleSend()} 
            style={{ backgroundColor: '#4A90E2', color: '#fff', border: 'none', borderRadius: '50%', width: '40px', height: '40px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '18px' }}
          >
            ▲
          </button>
        </div>
      </div>
    </div>
  );
}