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

  // 1. 初回起動・Service Worker登録・localStorage読み込み
  useEffect(() => {
    // Service Workerの登録（PWA通知用）
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js')
        .then(reg => console.log('Service Worker 準備完了:', reg.scope))
        .catch(err => console.log('Service Worker 登録失敗:', err));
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
    
    // 名前がない場合は設定画面を出す
    if (!savedName) setShowSettings(true);
  }, []);

  // 2. 1秒おきの自動更新（ポーリング）
  useEffect(() => {
    fetchMessages();
    const interval = setInterval(() => {
      fetchMessages();
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // 3. データ取得
  const fetchMessages = async () => {
    const { data } = await supabase.from('messages').select('*').order('id', { ascending: true });
    if (data) setMessages(data);
  };

  // 4. スクロール制御
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  // 5. 送信処理
  const handleSend = async (imgUrl?: string) => {
    if (!input.trim() && !imgUrl) return;
    const msg = { content: input, sender_id: myId, sender_name: myName, image_url: imgUrl };
    const { error } = await supabase.from('messages').insert([msg]);
    if (!error) {
      setInput('');
      fetchMessages();
    }
  };

  // 6. 画像アップロード
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    const fileName = `${Math.random()}.${file.name.split('.').pop()}`;
    
    const { error: uploadError } = await supabase.storage.from('chat-images').upload(fileName, file);
    if (uploadError) {
      alert('アップロード失敗。設定を確認してください。');
      setIsUploading(false);
      return;
    }

    const { data: { publicUrl } } = supabase.storage.from('chat-images').getPublicUrl(fileName);
    await handleSend(publicUrl);
    setIsUploading(false);
  };

  // 通知許可のリクエスト
  const requestNotification = async () => {
    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      alert('通知がオンになりました！');
    } else {
      alert('ブラウザの設定から通知を許可してください。');
    }
  };

  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' });
  };

  // --- 設定画面 ---
  if (showSettings) {
    return (
      <div style={{ backgroundColor: '#fff', minHeight: '100vh', padding: '40px 20px', display: 'flex', flexDirection: 'column', alignItems: 'center', color: '#000', fontFamily: 'sans-serif' }}>
        <h2 style={{ marginBottom: '30px', fontWeight: 'bold' }}>アプリの設定</h2>
        
        {/* 通知ガイド */}
        <div style={{ width: '100%', maxWidth: '350px', backgroundColor: '#f9f9f9', padding: '20px', borderRadius: '15px', marginBottom: '25px', border: '1px solid #eee' }}>
          <p style={{ fontSize: '14px', marginBottom: '10px', fontWeight: 'bold' }}>通知を受け取る</p>
          <button onClick={requestNotification} style={{ width: '100%', padding: '12px', backgroundColor: '#34C759', color: '#fff', border: 'none', borderRadius: '10px', fontWeight: 'bold', cursor: 'pointer' }}>
            通知をオンにする
          </button>
        </div>

        {/* PWAガイド */}
        <div style={{ width: '100%', maxWidth: '350px', backgroundColor: '#f0f7ff', padding: '20px', borderRadius: '15px', marginBottom: '25px', fontSize: '13px', color: '#444', lineHeight: '1.6' }}>
          <p style={{ fontWeight: 'bold', color: '#007AFF' }}>スマホアプリとして使う方法</p>
          <p><strong>iPhone:</strong> Safari下の「共有ボタンから<strong>「ホーム画面に追加」</strong></p>
          <p><strong>Android:</strong> ブラウザの「︙」から<strong>「アプリをインストール」</strong></p>
        </div>

        <input 
          value={myName} 
          onChange={(e) => setMyName(e.target.value)} 
          placeholder="お名前を入力"
          style={{ width: '100%', maxWidth: '350px', padding: '15px', backgroundColor: '#f0f0f0', border: '1px solid #ddd', borderRadius: '12px', fontSize: '16px', marginBottom: '20px', outline: 'none' }} 
        />
        
        <button 
          onClick={() => { if(myName.trim()){ localStorage.setItem('chat_user_name', myName); setShowSettings(false); } }} 
          style={{ width: '100%', maxWidth: '350px', padding: '15px', backgroundColor: '#4A90E2', color: '#fff', border: 'none', borderRadius: '12px', fontWeight: 'bold', fontSize: '18px', cursor: 'pointer' }}
        >
          チャットをはじめる
        </button>
      </div>
    );
  }

  // --- メイン画面 ---
  return (
    <div style={{ position: 'fixed', inset: 0, backgroundColor: '#f0f2f5', display: 'flex', justifyContent: 'center', color: '#000', fontFamily: 'sans-serif' }}>
      <div style={{ width: '100%', maxWidth: '500px', backgroundColor: '#fff', display: 'flex', flexDirection: 'column', height: '100%', boxShadow: '0 0 20px rgba(0,0,0,0.05)' }}>
        
        {/* ヘッダー */}
        <div style={{ padding: '10px 15px', borderBottom: '1px solid #eee', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff' }}>
          <button onClick={() => setShowSettings(true)} style={{ background: 'none', border: 'none', fontSize: '20px', cursor: 'pointer' }}>設定</button>
          <span style={{ fontSize: '14px', fontWeight: 'bold' }}>{myName}</span>
          <button onClick={async () => { if(confirm('メッセージを全削除しますか？')) await supabase.from('messages').delete().neq('id', 0); fetchMessages(); }} style={{ color: '#ff4d4f', fontSize: '10px', background: 'none', border: '1px solid #ff4d4f', padding: '3px 8px', borderRadius: '5px' }}>全削除</button>
        </div>

        {/* メッセージ一覧 */}
        <div ref={scrollRef} style={{ flex: 1, overflowY: 'auto', padding: '15px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {messages.map((m) => {
            const isMine = m.sender_id === myId;
            return (
              <div key={m.id} style={{ alignSelf: isMine ? 'flex-end' : 'flex-start', maxWidth: '85%' }}>
                {!isMine && <div style={{ fontSize: '11px', color: '#888', marginLeft: '5px', marginBottom: '3px' }}>{m.sender_name}</div>}
                <div style={{ display: 'flex', alignItems: 'flex-end', gap: '5px', flexDirection: isMine ? 'row-reverse' : 'row' }}>
                  <div style={{ backgroundColor: isMine ? '#4A90E2' : '#f0f0f0', padding: '10px 14px', borderRadius: '18px', color: isMine ? '#fff' : '#000', boxShadow: '0 1px 2px rgba(0,0,0,0.1)' }}>
                    {m.image_url && (
                      <img src={m.image_url} alt="pic" style={{ maxWidth: '100%', borderRadius: '10px', display: 'block', marginBottom: m.content ? '8px' : '0' }} />
                    )}
                    {m.content && <div style={{ fontSize: '15px', wordBreak: 'break-all', lineHeight: '1.4' }}>{m.content}</div>}
                  </div>
                  <div style={{ fontSize: '9px', color: '#bbb', minWidth: '35px' }}>{formatTime(m.created_at)}</div>
                </div>
              </div>
            );
          })}
          {isUploading && <div style={{ alignSelf: 'flex-end', fontSize: '10px', color: '#888' }}>送信中...</div>}
        </div>

        {/* 入力欄 */}
        <div style={{ padding: '10px', display: 'flex', gap: '8px', borderTop: '1px solid #eee', alignItems: 'center', backgroundColor: '#fff', paddingBottom: 'calc(10px + env(safe-area-inset-bottom))' }}>
          <button onClick={() => fileInputRef.current?.click()} style={{ background: 'none', border: 'none', fontSize: '24px', cursor: 'pointer', color: '#4A90E2', padding: '0 5px' }}>＋</button>
          <input type="file" ref={fileInputRef} onChange={handleImageUpload} accept="image/*" style={{ display: 'none' }} />
          <input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if(e.key === 'Enter' && !e.nativeEvent.isComposing) handleSend(); }} style={{ flex: 1, padding: '12px 18px', borderRadius: '25px', border: '1px solid #ddd', backgroundColor: '#f8f9fa', color: '#000', outline: 'none', fontSize: '16px' }} placeholder="メッセージを入力" />
          <button onClick={() => handleSend()} style={{ backgroundColor: '#4A90E2', color: '#fff', border: 'none', borderRadius: '50%', width: '40px', height: '40px', cursor: 'pointer', fontSize: '18px' }}>▲</button>
        </div>
      </div>
    </div>
  );
}