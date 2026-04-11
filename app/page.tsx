'use client';
import { useState, useEffect, useRef } from 'react';
import { createClient } from '@supabase/supabase-js';

// --- Supabase設定 ---
const SUPABASE_URL = 'https://usrdvhkgcnvcuqjvwetd.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_ixVVmyGpp43FnReNcLhwlw_pPTYf6Ii';

// リアルタイム通信を最優先にする設定
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  realtime: { params: { eventsPerSecond: 10 } }
});

// ユーザー識別用のID生成（リロードしても「自分」を維持）
const MY_ID = typeof window !== 'undefined' ? (localStorage.getItem('chat_user_id') || Math.random().toString(36).substring(7)) : '';
if (typeof window !== 'undefined') localStorage.setItem('chat_user_id', MY_ID);

export default function ChatApp() {
  const [messages, setMessages] = useState<{ id: number, content: string, sender_id: string }[]>([]);
  const [input, setInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);

  // 1. 初回データ取得 & リアルタイム監視
  useEffect(() => {
    fetchMessages();

    // Supabaseからの通知をリアルタイムで受け取る設定
    const channel = supabase
      .channel('realtime_messages')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, (payload) => {
        console.log('Change detected:', payload);
        fetchMessages(); // 変更（追加や削除）があったらリストを更新
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  const fetchMessages = async () => {
    const { data, error } = await supabase.from('messages').select('*').order('id', { ascending: true });
    if (error) {
      setErrorMsg('読み込み失敗: ' + error.message);
    } else if (data) {
      setMessages(data);
    }
  };

  // 2. メッセージが増えたら自動で一番下へスクロール
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  // 3. メッセージ送信
  const handleSend = async () => {
    if (!input.trim()) return;
    const msg = { content: input, sender_id: MY_ID };
    setErrorMsg('');
    const { error } = await supabase.from('messages').insert([msg]);
    if (error) {
      setErrorMsg('送信失敗: ' + error.message);
    } else {
      setInput('');
    }
  };

  // 4. 全削除（削除権限の設定が必要）
  const clearMessages = async () => {
    if (confirm('すべてのメッセージを削除していい？')) {
      setErrorMsg('');
      const { error } = await supabase.from('messages').delete().neq('id', 0);
      if (error) {
        setErrorMsg('削除失敗: ' + error.message);
      } else {
        setMessages([]); // 自分の画面も即座に空にする
      }
    }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, backgroundColor: '#f0f2f5', display: 'flex', justifyContent: 'center', fontFamily: 'sans-serif' }}>
      
      {/* メインコンテナ（最大500px、画面いっぱいの高さ） */}
      <div style={{ width: '100%', maxWidth: '500px', backgroundColor: '#fff', display: 'flex', flexDirection: 'column', height: '100%', boxShadow: '0 0 15px rgba(0,0,0,0.1)' }}>
        
        {/* ヘッダー */}
        <div style={{ padding: '12px 15px', borderBottom: '1px solid #eee', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff' }}>
          <span style={{ fontSize: '11px', fontWeight: 'bold', color: '#aaa', letterSpacing: '1px' }}>PRIVATE CHAT</span>
          <button onClick={clearMessages} style={{ color: '#ff4d4f', border: '1px solid #ff4d4f', background: 'none', borderRadius: '4px', fontSize: '10px', padding: '2px 8px', cursor: 'pointer' }}>CLEAR ALL</button>
        </div>

        {/* エラー表示エリア */}
        {errorMsg && (
          <div style={{ backgroundColor: '#fff0f0', color: '#ff4d4f', padding: '8px', fontSize: '11px', textAlign: 'center', borderBottom: '1px solid #ffebeb' }}>
            {errorMsg}
          </div>
        )}

        {/* メッセージ表示（ここだけスクロール） */}
        <div ref={scrollRef} style={{ flex: 1, overflowY: 'auto', padding: '20px', display: 'flex', flexDirection: 'column', gap: '15px', scrollBehavior: 'smooth' }}>
          {messages.map((m) => {
            const isMine = m.sender_id === MY_ID;
            return (
              <div key={m.id} style={{ alignSelf: isMine ? 'flex-end' : 'flex-start', maxWidth: '85%' }}>
                <div 
                  style={{ 
                    backgroundColor: isMine ? '#4A90E2' : '#f0f0f0', 
                    padding: '12px 16px', 
                    borderRadius: '18px',
                    borderBottomRightRadius: isMine ? '2px' : '18px',
                    borderBottomLeftRadius: isMine ? '18px' : '2px',
                    color: isMine ? '#fff' : '#333',
                    fontSize: '15px',
                    boxShadow: '0 1px 2px rgba(0,0,0,0.05)'
                  }}
                >
                  {m.content}
                </div>
              </div>
            );
          })}
        </div>

        {/* 入力エリア（一番下に固定） */}
        <div style={{ padding: '15px', borderTop: '1px solid #eee', display: 'flex', gap: '10px', paddingBottom: 'calc(15px + env(safe-area-inset-bottom))', backgroundColor: '#fff' }}>
          <input 
            value={input} 
            onChange={(e) => setInput(e.target.value)} 
            onKeyDown={(e) => e.key === 'Enter' && handleSend()} 
            style={{ flex: 1, padding: '12px 18px', borderRadius: '24px', border: '1px solid #ddd', backgroundColor: '#f8f9fa', color: '#000', outline: 'none', fontSize: '16px' }} 
            placeholder="Aa" 
          />
          <button onClick={handleSend} style={{ backgroundColor: '#4A90E2', color: '#fff', border: 'none', borderRadius: '50%', width: '44px', height: '44px', display: 'flex', justifyContent: 'center', alignItems: 'center', fontSize: '20px', cursor: 'pointer' }}>▲</button>
        </div>
      </div>
    </div>
  );
}