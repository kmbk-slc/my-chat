'use client';

import { useState } from 'react';

export default function ChatPage() {
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [pin, setPin] = useState('');
  const [messages, setMessages] = useState<{id: number, text: string}[]>([]);
  const [inputText, setInputText] = useState('');

  const CORRECT_PIN = "1234";

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pin === CORRECT_PIN) {
      setIsAuthorized(true);
    } else {
      alert("暗証番号が違うよ！");
      setPin('');
    }
  };

  const sendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;
    const newMessage = { id: Date.now(), text: inputText };
    setMessages((prev) => [...prev, newMessage]);
    setInputText('');
  };

  // 外側の枠（スマホでも見やすいように調整）
  const containerStyle: React.CSSProperties = {
    padding: '20px',
    maxWidth: '500px',
    margin: '0 auto',
    fontFamily: 'sans-serif',
    minHeight: '100vh',
    backgroundColor: '#ffffff', // 背景を白に固定
    color: '#333333',           // 文字色を濃いグレーに固定
  };

  if (!isAuthorized) {
    return (
      <div style={containerStyle}>
        <div style={{ textAlign: 'center', marginTop: '100px' }}>
          <h2 style={{ fontSize: '1.2rem', marginBottom: '20px' }}>🔒 暗証番号を入力</h2>
          <form onSubmit={handlePinSubmit}>
            <input 
              type="tel" // iPhoneで数字キーボードが出るように
              pattern="[0-9]*"
              value={pin} 
              onChange={(e) => setPin(e.target.value)} 
              placeholder="PINを入力"
              style={{ padding: '12px', borderRadius: '8px', border: '1px solid #ccc', width: '150px', fontSize: '16px' }}
            />
            <button type="submit" style={{ display: 'block', margin: '20px auto', padding: '10px 30px', background: '#0070f3', color: '#fff', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}>
              入室
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div style={containerStyle}>
      <h2 style={{ fontSize: '1.2rem', borderBottom: '2px solid #eee', paddingBottom: '10px' }}>秘密のチャットルーム</h2>
      
      <div style={{ border: '1px solid #eee', height: '60vh', overflowY: 'scroll', padding: '15px', marginBottom: '15px', borderRadius: '10px', backgroundColor: '#f9f9f9' }}>
        {messages.length === 0 && <p style={{ color: '#999', textAlign: 'center' }}>まだメッセージはありません。</p>}
        {messages.map((m) => (
          <div key={m.id} style={{ display: 'flex', marginBottom: '10px' }}>
            <div style={{ background: '#0070f3', color: '#fff', padding: '10px 15px', borderRadius: '15px', borderBottomRightRadius: '2px', marginLeft: 'auto', maxWidth: '80%', wordBreak: 'break-all' }}>
              {m.text}
            </div>
          </div>
        ))}
      </div>

      <form onSubmit={sendMessage} style={{ display: 'flex', gap: '8px' }}>
        <input 
          value={inputText} 
          onChange={(e) => setInputText(e.target.value)} 
          placeholder="メッセージを入力..."
          style={{ flex: 1, padding: '12px', borderRadius: '25px', border: '1px solid #ccc', fontSize: '16px', outline: 'none' }}
        />
        <button type="submit" style={{ background: '#0070f3', color: '#fff', border: 'none', borderRadius: '50%', width: '45px', height: '45px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px' }}>
          ➤
        </button>
      </form>
    </div>
  );
}
