'use client';
import { useState, useEffect, useRef } from 'react';
import { createClient } from '@supabase/supabase-js';

// --- Supabase インスタンスの初期化（コンポーネント外で定義して重複を防ぐ） ---
const SUPABASE_URL = 'https://usrdvhkgcnvcuqjvwetd.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_ixVVmyGpp43FnReNcLhwlw_pPTYf6Ii';
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

interface Message {
  id: number;
  content: string;
  sender_id: string;
  sender_name: string;
  created_at: string;
  image_url?: string;
  reactions: Record<string, string[]>;
  parent_id?: number;
}

export default function ChatApp() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [myName, setMyName] = useState('');
  const [myId, setMyId] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [activeTab, setActiveTab] = useState<'settings' | 'terms' | 'log'>('settings');
  const [replyTarget, setReplyTarget] = useState<Message | null>(null);
  const [typingUsers, setTypingUsers] = useState<string[]>([]);

  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const channelRef = useRef<any>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    // 1. ユーザー情報の初期化
    const savedName = localStorage.getItem('chat_user_name');
    let savedId = localStorage.getItem('chat_user_id');
    if (!savedId) {
      savedId = Math.random().toString(36).substring(7);
      localStorage.setItem('chat_user_id', savedId);
    }
    setMyId(savedId);
    if (savedName) setMyName(savedName);
    else setShowSettings(true);

    fetchMessages();

    // 2. リアルタイム購読の設定
    const channel = supabase.channel('chat_room', {
      config: { presence: { key: savedId } }
    });

    channel
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, (payload) => {
        if (payload.eventType === 'INSERT') {
          const newMessage = payload.new as Message;
          setMessages((prev) => {
            if (prev.find(m => m.id === newMessage.id)) return prev;
            return [...prev, newMessage];
          });
          if (newMessage.sender_id !== savedId) {
            sendNotification(newMessage.sender_name, newMessage.content);
          }
        } else if (payload.eventType === 'UPDATE') {
          setMessages((prev) => prev.map(m => m.id === payload.new.id ? (payload.new as Message) : m));
        } else if (payload.eventType === 'DELETE') {
          fetchMessages();
        }
      })
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        const users = Object.values(state)
          .flat()
          .filter((u: any) => u.isTyping && u.id !== savedId)
          .map((u: any) => u.name);
        setTypingUsers([...new Set(users)] as string[]);
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          channelRef.current = channel;
        }
      });

    return () => { supabase.removeChannel(channel); };
  }, [myName]);

  const fetchMessages = async () => {
    const { data } = await supabase.from('messages').select('*').order('id', { ascending: true });
    if (data) setMessages(data);
  };

  const sendNotification = (name: string, content: string) => {
    if (Notification.permission === "granted") {
      new Notification(`${name}さん`, { body: content || "画像が届きました" });
    }
  };

  const handleTyping = () => {
    if (!channelRef.current || !myName) return;
    channelRef.current.track({ id: myId, name: myName, isTyping: true });
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      channelRef.current.track({ id: myId, name: myName, isTyping: false });
    }, 3000);
  };

  const handleSend = async (imgUrl?: string) => {
    if (!input.trim() && !imgUrl) return;
    const msg = { 
      content: input, 
      sender_id: myId, 
      sender_name: myName, 
      image_url: imgUrl,
      parent_id: replyTarget?.id || null 
    };
    if (channelRef.current) channelRef.current.track({ id: myId, name: myName, isTyping: false });

    const { error } = await supabase.from('messages').insert([msg]);
    if (!error) {
      setInput('');
      setReplyTarget(null);
    }
  };

  const handleReaction = async (msgId: number, currentReactions: any, emoji: string) => {
    const reactions = { ...(currentReactions || {}) };
    if (!reactions[emoji]) reactions[emoji] = [];
    if (reactions[emoji].includes(myId)) {
      reactions[emoji] = reactions[emoji].filter((id: string) => id !== myId);
    } else {
      reactions[emoji].push(myId);
    }
    if (reactions[emoji].length === 0) delete reactions[emoji];
    await supabase.from('messages').update({ reactions }).eq('id', msgId);
  };

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, typingUsers]);

  // --- 設定・規約・ログ画面 ---
  if (showSettings) {
    return (
      <div style={{ backgroundColor: '#fff', minHeight: '100vh', padding: '20px', color: '#000', fontFamily: 'sans-serif' }}>
        {activeTab !== 'settings' && (
          <button onClick={() => setActiveTab('settings')} style={{ marginBottom: '20px', border: 'none', background: 'none', color: '#4A90E2', fontSize: '16px', cursor: 'pointer' }}>← 戻る</button>
        )}

        {activeTab === 'terms' && (
          <div style={{ maxWidth: '600px', margin: '0 auto' }}>
            <h2 style={{ fontSize: '20px', marginBottom: '20px' }}>利用規約・ガイドライン</h2>
            <div style={{ backgroundColor: '#f9f9f9', padding: '20px', borderRadius: '12px', fontSize: '13px', lineHeight: '1.6', height: '70vh', overflowY: 'auto', border: '1px solid #eee' }}>
              <h3>1. 「みんなでチャット」利用規約</h3>
              <p>本規約は、本サービス「みんなでチャット（通称：みんチャ）」を利用するすべてのユーザーに適用されます。利用を開始した時点で、本規約に同意したものとみなします。</p>
              <strong>第1条（利用形態）</strong>
              <p>本サービスはアカウント登録を必要とせず、誰でも即座に利用できるものとします。ユーザーは、利用の都度、任意の表示名（ハンドルネーム）を設定できるものとします。</p>
              <strong>第2条（名前の設定に関する制限）</strong>
              <p>名前（ハンドルネーム）の設定において、以下の項目に該当する名前の使用を禁止します。<br/>・運営者、管理者、または実在の著名人・団体になりすます名前。<br/>・卑猥、暴力的、または差別的な表現を含む名前。<br/>・個人を特定できる情報（電話番号や住所など）を含む名前。<br/>・その他、他者に不快感を与える名前。</p>
              <strong>第3条（禁止事項）</strong>
              <p>ユーザーは、以下の行為を行ってはなりません。<br/>・荒らし行為：短時間での連続投稿、無意味な文字列の羅列、過度な改行。<br/>・誹謗中傷：特定の利用者や個人、団体を攻撃、晒し、または侮辱する行為。<br/>・出会い目的：直接会うことを目的とした誘い、または個人の連絡先（SNS ID含む）の交換。<br/>・不適切コンテンツ：公序良俗に反するテキスト、URLの投稿。</p>
              <strong>第4条（利用制限）</strong>
              <p>運営は、規約違反が確認された場合、事前の通知なく以下の措置を取ることができます。<br/>・該当する投稿の削除。<br/>・接続IPアドレス等の情報に基づく、一時的または永続的なアクセス制限。</p>
              <strong>第5条（免責事項）</strong>
              <p>・本サービスは匿名性が高いため、ユーザー同士のトラブルについて運営は一切関与せず、責任を負いません。<br/>・サービスの内容は予告なく変更・停止される場合があります。</p>
              
              <h3 style={{ marginTop: '20px' }}>2. コミュニティ・ガイドライン</h3>
              <p><strong>【名前（ハンドルネーム）の設定について】</strong><br/>・自由な命名：ニックネームだけでなく、名前を用いた親しみやすい設定も可能です。<br/>・なりすましの禁止：他者や運営スタッフと誤認させるような名前、公序良俗に反する名称の使用は、制限の対象となる場合があります。<br/>・自己責任の原則：名前から個人が過度に特定されないよう、ご自身での管理をお願いします。</p>
              <p><strong>【健全な交流のために】</strong><br/>・他者への敬意：相手を尊重し、建設的なコミュニケーションを心がけてください。<br/>・返信・リアクションの活用：新機能の「返信」や「リアクション」を使い、ポジティブな交流を広げましょう。<br/>・嫌がらせの禁止：執拗な追い回し、過度な反論、暴言は厳に慎んでください。</p>
              <p><strong>【情報の取り扱いと安全管理】</strong><br/>・安易な個人情報の開示禁止：深刻なトラブルに繋がりかねない情報の投稿は行わないでください。<br/>・不審なURLへの注意：他者が投稿した外部サイトへのリンクを不用意に踏まないよう注意してください。</p>
            </div>
          </div>
        )}

        {activeTab === 'log' && (
          <div style={{ maxWidth: '600px', margin: '0 auto' }}>
            <h2 style={{ fontSize: '20px', marginBottom: '20px' }}>アップデートログ (Update Log)</h2>
            <div style={{ backgroundColor: '#f9f9f9', padding: '20px', borderRadius: '12px', height: '70vh', overflowY: 'auto', border: '1px solid #eee' }}>
              <div style={{ marginBottom: '20px' }}>
                <span style={{ backgroundColor: '#4A90E2', color: '#fff', padding: '2px 8px', borderRadius: '4px', fontSize: '12px' }}>2026.04.12</span>
                <ul style={{ fontSize: '14px', marginTop: '10px' }}>
                  <li><strong>【新機能】リアクション機能の追加</strong>：メッセージに絵文字等で反応できるようになりました。</li>
                  <li><strong>【新機能】返信（リプライ）機能の追加</strong>：特定の投稿に対して直接返信ができるようになりました。</li>
                  <li><strong>【管理】利用規約の新規制定</strong>：サービス利用ルールを明確化した「利用規約」を公開しました。</li>
                </ul>
              </div>
              <hr style={{ border: 'none', borderTop: '1px solid #ddd', margin: '20px 0' }} />
              <h3 style={{ fontSize: '16px' }}>4. 今後のアップデート予定</h3>
              <ul style={{ fontSize: '14px', color: '#666', lineHeight: '1.8' }}>
                <li><strong>セキュリティの強化</strong>：脆弱性の対策や不正アクセス防止など、システムの安全性向上を図ります。</li>
                <li><strong>iOS端末への通知機能の追加</strong>：iPhone等の環境において、メッセージ受信時の通知機能を検討中です。</li>
                <li><strong>通信の暗号化</strong>：通信を安全に保護する仕組みの導入を検証しています。（※実装時期未定）</li>
              </ul>
            </div>
          </div>
        )}

        {activeTab === 'settings' && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: '40px' }}>
            <h2>設定</h2>
            <div style={{ width: '100%', maxWidth: '350px', backgroundColor: '#f9f9f9', padding: '25px', borderRadius: '20px', border: '1px solid #eee', marginBottom: '20px' }}>
              <input value={myName} onChange={(e) => setMyName(e.target.value)} placeholder="名前を入力" style={{ width: '100%', padding: '15px', borderRadius: '12px', border: '1px solid #ddd', marginBottom: '20px', boxSizing: 'border-box' }} />
              <button onClick={() => { if(myName.trim()){localStorage.setItem('chat_user_name', myName); setShowSettings(false);}}} style={{ width: '100%', padding: '15px', backgroundColor: '#4A90E2', color: '#fff', border: 'none', borderRadius: '12px', fontWeight: 'bold' }}>保存して開始</button>
            </div>
            <button onClick={() => setActiveTab('terms')} style={{ color: '#4A90E2', background: 'none', border: 'none', marginBottom: '10px', textDecoration: 'underline', cursor: 'pointer' }}>利用規約・ガイドライン</button>
            <button onClick={() => setActiveTab('log')} style={{ color: '#4A90E2', background: 'none', border: 'none', marginBottom: '20px', textDecoration: 'underline', cursor: 'pointer' }}>アップデートログ</button>
            <button onClick={() => setShowSettings(false)} style={{ color: '#888', border: 'none', background: 'none' }}>キャンセル</button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div style={{ position: 'fixed', inset: 0, backgroundColor: '#f0f2f5', display: 'flex', justifyContent: 'center', color: '#000', fontFamily: 'sans-serif' }}>
      <div style={{ width: '100%', maxWidth: '500px', backgroundColor: '#fff', display: 'flex', flexDirection: 'column' }}>
        <div style={{ padding: '10px 15px', borderBottom: '1px solid #eee', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button onClick={() => { setActiveTab('settings'); setShowSettings(true); }} style={{ background: 'none', border: 'none', color: '#4A90E2' }}>設定</button>
          <span style={{ fontWeight: 'bold' }}>{myName}</span>
          <div style={{ width: '40px' }} />
        </div>

        <div ref={scrollRef} style={{ flex: 1, overflowY: 'auto', padding: '15px', display: 'flex', flexDirection: 'column', gap: '15px' }}>
          {messages.map((m) => {
            const isMine = m.sender_id === myId;
            const parentMsg = messages.find(p => p.id === m.parent_id);
            return (
              <div key={m.id} style={{ alignSelf: isMine ? 'flex-end' : 'flex-start', maxWidth: '85%' }}>
                {!isMine && <div style={{ fontSize: '11px', color: '#888', marginBottom: '2px' }}>{m.sender_name}</div>}
                {parentMsg && (
                  <div style={{ fontSize: '11px', background: '#f8f9fa', padding: '5px 10px', borderRadius: '10px 10px 0 0', border: '1px solid #eee', borderBottom: 'none', color: '#666', marginBottom: '-5px' }}>
                    <small>↩ {parentMsg.sender_name}: {parentMsg.content.substring(0, 15)}...</small>
                  </div>
                )}
                <div style={{ backgroundColor: isMine ? '#4A90E2' : '#f0f0f0', padding: '10px 14px', borderRadius: '18px', color: isMine ? '#fff' : '#000', position: 'relative' }}>
                  {m.image_url && <img src={m.image_url} style={{ maxWidth: '100%', borderRadius: '10px', display: 'block', marginBottom: '5px' }} />}
                  <div style={{ wordBreak: 'break-all' }}>{m.content}</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '6px' }}>
                    {Object.entries(m.reactions || {}).map(([emoji, ids]: [string, any]) => (
                      <div key={emoji} onClick={() => handleReaction(m.id, m.reactions, emoji)} style={{ fontSize: '12px', background: ids.includes(myId) ? 'rgba(255,255,255,0.3)' : 'rgba(0,0,0,0.05)', padding: '2px 6px', borderRadius: '10px', cursor: 'pointer' }}>
                        {emoji} {ids.length}
                      </div>
                    ))}
                    <button onClick={() => { const e = prompt('絵文字？'); if(e) handleReaction(m.id, m.reactions, e); }} style={{ border: 'none', background: 'none', fontSize: '14px', cursor: 'pointer' }}>☺︎</button>
                    <button onClick={() => setReplyTarget(m)} style={{ border: 'none', background: 'none', fontSize: '14px', cursor: 'pointer', marginLeft: '5px' }}>↩</button>
                  </div>
                </div>
              </div>
            );
          })}
          {typingUsers.length > 0 && <div style={{ fontSize: '12px', color: '#888', fontStyle: 'italic' }}>{typingUsers.join(', ')} が入力中...</div>}
        </div>

        <div style={{ padding: '10px', borderTop: '1px solid #eee', paddingBottom: 'calc(10px + env(safe-area-inset-bottom))' }}>
          {replyTarget && (
            <div style={{ fontSize: '12px', padding: '5px 10px', background: '#f8f9fa', borderRadius: '10px', marginBottom: '8px', display: 'flex', justifyContent: 'space-between' }}>
              <span>返信先: <strong>{replyTarget.sender_name}</strong></span>
              <button onClick={() => setReplyTarget(null)} style={{ border: 'none', background: 'none', color: '#ff4d4f' }}>✕</button>
            </div>
          )}
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <button onClick={() => fileInputRef.current?.click()} style={{ fontSize: '20px', color: '#4A90E2', background: 'none', border: 'none' }}>＋</button>
            <input type="file" ref={fileInputRef} onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                const fileName = `${Math.random()}.${file.name.split('.').pop()}`;
                supabase.storage.from('chat-images').upload(fileName, file).then(({ data }) => {
                  if (data) {
                    const { data: { publicUrl } } = supabase.storage.from('chat-images').getPublicUrl(fileName);
                    handleSend(publicUrl);
                  }
                });
              }
            }} accept="image/*" style={{ display: 'none' }} />
            <input value={input} onChange={(e) => { setInput(e.target.value); handleTyping(); }} onKeyDown={(e) => { if(e.key === 'Enter' && !e.nativeEvent.isComposing) handleSend(); }} placeholder="メッセージを入力" style={{ flex: 1, padding: '12px 15px', borderRadius: '20px', border: '1px solid #ddd', outline: 'none' }} />
            <button onClick={() => handleSend()} style={{ backgroundColor: '#4A90E2', color: '#fff', border: 'none', width: '40px', height: '40px', borderRadius: '50%', cursor: 'pointer' }}>▲</button>
          </div>
        </div>
      </div>
    </div>
  );
}