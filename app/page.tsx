'use client';
import { useState, useEffect, useRef } from 'react';
import { createClient } from '@supabase/supabase-js';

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
  room_id?: string | null;
}

interface Room {
  id: string;
  name: string | null;
  participant_ids: string[];
  is_dm: boolean;
}

export default function ChatApp() {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [currentRoomId, setCurrentRoomId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [myName, setMyName] = useState('');
  const [myId, setMyId] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [activeTab, setActiveTab] = useState<'settings' | 'terms' | 'log'>('settings');
  const [replyTarget, setReplyTarget] = useState<Message | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesJsonRef = useRef('');
  const lastMessageCount = useRef(0);

  useEffect(() => {
    const savedName = localStorage.getItem('chat_user_name');
    let savedId = localStorage.getItem('chat_user_id');
    if (!savedId) {
      savedId = Math.random().toString(36).substring(7);
      localStorage.setItem('chat_user_id', savedId);
    }
    setMyId(savedId);
    if (savedName) setMyName(savedName);
    else setShowSettings(true);

    const interval = setInterval(() => {
      fetchRooms();
      fetchMessages();
    }, 1000);

    return () => clearInterval(interval);
  }, [currentRoomId, myId]);

  const fetchRooms = async () => {
    const { data, error } = await supabase
      .from('rooms')
      .select('*')
      .contains('participant_ids', [myId]);
    if (!error && data) setRooms(data);
  };

  const fetchMessages = async () => {
    let query = supabase.from('messages').select('*').order('id', { ascending: true });
    if (currentRoomId) query = query.eq('room_id', currentRoomId);
    else query = query.is('room_id', null);

    const { data, error } = await query;
    if (!error && data) {
      const currentJson = JSON.stringify(data);
      if (currentJson !== messagesJsonRef.current) {
        if (data.length > lastMessageCount.current && lastMessageCount.current !== 0) {
          const lastMsg = data[data.length - 1];
          if (lastMsg.sender_id !== myId && Notification.permission === "granted") {
            new Notification(`${lastMsg.sender_name}さん`, { body: lastMsg.content || "画像が届きました" });
          }
        }
        setMessages(data);
        messagesJsonRef.current = currentJson;
        lastMessageCount.current = data.length;
      }
    }
  };

  const startDM = async (targetId: string, targetName: string) => {
    if (targetId === myId) return;
    const existing = rooms.find(r => r.is_dm && r.participant_ids.includes(targetId) && r.participant_ids.includes(myId));
    if (existing) {
      setCurrentRoomId(existing.id);
      setIsSidebarOpen(false);
      return;
    }
    const { data, error } = await supabase.from('rooms').insert([{
      name: null, // 個別の名前を保存せず、動的に表示するように変更
      is_dm: true,
      participant_ids: [myId, targetId]
    }]).select();
    if (!error && data) {
      setCurrentRoomId(data[0].id);
      setIsSidebarOpen(false);
    }
  };

  // ルーム名を表示する関数（DMなら相手の名前を、グループならルーム名を返す）
  const getRoomDisplayName = (room: Room) => {
    if (room.is_dm) {
      // メッセージ履歴から相手の名前を探す（もっとも簡単な方法）
      const otherMessage = messages.find(m => m.sender_id !== myId && room.participant_ids.includes(m.sender_id));
      if (otherMessage) return `${otherMessage.sender_name} とのDM`;
      return "DMルーム";
    }
    return room.name || '不明なルーム';
  };

  const handleSend = async (imgUrl?: string) => {
    if (!input.trim() && !imgUrl) return;
    const msg = { 
      content: input, 
      sender_id: myId, 
      sender_name: myName, 
      image_url: imgUrl,
      parent_id: replyTarget?.id || null,
      room_id: currentRoomId
    };
    const { error } = await supabase.from('messages').insert([msg]);
    if (!error) {
      setInput('');
      setReplyTarget(null);
      fetchMessages();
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
    fetchMessages();
  };

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages]);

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
              <p>本サービスはアカウント登録を必要とせず、誰でも即座に利用できるものとします。<br/>ユーザーは、利用の都度、任意の表示名（ハンドルネーム）を設定できるものとします。</p>
              <strong>第2条（名前の設定に関する制限）</strong>
              <p>名前（ハンドルネーム）の設定において、以下の項目に該当する名前の使用を禁止します。<br/>運営者、管理者、または実在の著名人・団体なりすます名前。<br/>卑猥、暴力的、または差別的な表現を含む名前。<br/>個人を特定できる情報（電話番号や住所など）を含む名前。<br/>その他、他者に不快感を与える名前。</p>
              <strong>第3条（禁止事項）</strong>
              <p>ユーザーは、以下の行為を行ってはなりません。<br/>荒らし行為：短時間での連続投稿、無意味な文字列の羅列、過度な改行。<br/>誹謗中傷：特定の利用者や個人、団体を攻撃、晒し、または侮辱する行為。<br/>出会い目的：直接会うことを目的とした誘い、または個人の連絡先（SNS ID含む）の交換。<br/>不適切コンテンツ：公序良俗に反するテキスト、URLの投稿。</p>
              <strong>第4条（利用制限）</strong>
              <p>運営は、規約違反が確認された場合、事前の通知なく以下の措置を取ることができます。<br/>該当する投稿の削除。<br/>接続IPアドレス等の情報に基づく、一時的または永続的なアクセス制限。</p>
              <strong>第5条（免責事項）</strong>
              <p>本サービスは匿名性が高いため、ユーザー同士のトラブルについて運営は一切関与せず、責任を負いません。<br/>サービスの内容は予告なく変更・停止される場合があります。</p>
              <h3 style={{ marginTop: '20px' }}>2. コミュニティ・ガイドライン</h3>
              <p>本ガイドラインは、すべての利用者が「みんチャ」を安心かつ健全に利用できるよう、具体的な行動指針を定めたものです。</p>
              <strong>【名前（ハンドルネーム）の設定について】</strong>
              <p>自由な命名：ニックネームだけでなく、名前を用いた親しみやすい設定も可能です。<br/>なりすましの禁止：他者や運営スタッフと誤認させるような名前、公序良俗に反する名称の使用は、制限の対象となる場合があります。<br/>自己責任の原則：ニックネームを使用する場合も含め、名前から個人が過度に特定されないよう、ご自身での管理をお願いします。</p>
              <strong>【健全な交流のために】</strong>
              <p>他者への敬意：画面の向こうには一人の人間がいます。相手を尊重し、建設的なコミュニケーションを心がけてください。<br/>返信・リアクションの活用：新しく追加された「返信機能」や「リアクション機能」を使い、ポジティブな交流を広げましょう。<br/>嫌がらせの禁止：他者が嫌がる執拗な追い回し、過度な反論、暴言は厳に慎んでください。</p>
              <strong>【情報の取り扱いと安全管理】</strong>
              <p>安易な個人情報の開示禁止：住所、電話番号、詳細な所属先など、深刻なトラブルに繋がりかねない情報の投稿は行わないでください。<br/>不審なURLへの注意：他者が投稿した外部サイトへのリンクを不用意に踏まないよう注意してください。<br/>無視（スルー）の推奨：万が一、迷惑な利用者に遭遇した場合は、直接反論せず、反応を控えてください。</p>
            </div>
          </div>
        )}
        {activeTab === 'log' && (
          <div style={{ maxWidth: '600px', margin: '0 auto' }}>
            <h2 style={{ fontSize: '20px', marginBottom: '20px' }}>アップデートログ</h2>
            <div style={{ backgroundColor: '#f9f9f9', padding: '20px', borderRadius: '12px', height: '70vh', overflowY: 'auto', border: '1px solid #eee' }}>
              <h3>3. アップデートログ（Update Log）</h3>
              <p>「みんチャ」をより使いやすく、安全にするための最新の更新内容です。</p>
              <strong>2026.04.12</strong>
              <p>【新機能】リアクション機能の追加<br/>メッセージに対して絵文字等で反応できるようになりました。言葉を使わなくても、手軽に共感や挨拶を伝えることが可能です。</p>
              <p>【新機能】返信（リプライ）機能の追加<br/>特定の投稿に対して直接返信ができるようになりました。複数の話題が並行しても、スムーズに会話を追いかけることができます。</p>
              <p>【新機能】DM（ダイレクトメッセージ）機能の追加<br/>特定のユーザーと1対1で会話ができるようになりました。全体チャットでは話しにくい相談や、個人的なやり取りに活用いただけます。</p>
              <p>【管理】利用規約の新規制定<br/>皆様に安心してご利用いただけるよう、サービスの利用ルールを明確化した「利用規約」を公開・適用しました。</p>
              <h3>4. 今後のアップデート予定</h3>
              <p>セキュリティの強化：脆弱性の対策や不正アクセス防止など、システムの安全性向上を図ります。<br/>iOS端末への通知機能の追加：iPhone等のiOS環境において、メッセージを受け取った際の通知を可能にする機能を検討中です。<br/>通信の暗号化：ユーザーの皆様のプライバシーを守るため、通信を安全に保護する仕組みの導入を検証しています。※実装時期は未定です。</p>
            </div>
          </div>
        )}
        {activeTab === 'settings' && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: '40px' }}>
            <h2>設定</h2>
            <div style={{ width: '100%', maxWidth: '350px', backgroundColor: '#f9f9f9', padding: '25px', borderRadius: '20px', border: '1px solid #eee', marginBottom: '20px' }}>
              <input value={myName} onChange={(e) => setMyName(e.target.value)} placeholder="名前を入力" style={{ width: '100%', padding: '15px', borderRadius: '12px', border: '1px solid #ddd', marginBottom: '20px', boxSizing: 'border-box' }} />
              <button onClick={() => { if(myName.trim()){localStorage.setItem('chat_user_name', myName); setShowSettings(false);}}} style={{ width: '100%', padding: '15px', backgroundColor: '#4A90E2', color: '#fff', border: 'none', borderRadius: '12px', fontWeight: 'bold', cursor: 'pointer' }}>保存して開始</button>
            </div>
            <button onClick={() => setActiveTab('terms')} style={{ color: '#4A90E2', background: 'none', border: 'none', marginBottom: '10px', textDecoration: 'underline', cursor: 'pointer' }}>利用規約・ガイドライン</button>
            <button onClick={() => setActiveTab('log')} style={{ color: '#4A90E2', background: 'none', border: 'none', marginBottom: '20px', textDecoration: 'underline', cursor: 'pointer' }}>アップデートログ</button>
            <button onClick={() => setShowSettings(false)} style={{ color: '#888', border: 'none', background: 'none', cursor: 'pointer' }}>キャンセル</button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div style={{ position: 'fixed', inset: 0, backgroundColor: '#f0f2f5', display: 'flex', color: '#000', fontFamily: 'sans-serif' }}>
      <div style={{ 
        width: isSidebarOpen ? '250px' : '0', 
        overflow: 'hidden', 
        transition: '0.3s', 
        backgroundColor: '#2c3e50', 
        color: '#fff',
        display: 'flex',
        flexDirection: 'column',
        zIndex: 100
      }}>
        <div style={{ padding: '20px', fontWeight: 'bold', borderBottom: '1px solid #34495e' }}>みんチャ メニュー</div>
        <div 
          onClick={() => { setCurrentRoomId(null); setIsSidebarOpen(false); }}
          style={{ padding: '15px 20px', cursor: 'pointer', backgroundColor: currentRoomId === null ? '#34495e' : 'transparent' }}
        >
          🌐 全体チャット
        </div>
        <div style={{ padding: '10px 20px', fontSize: '12px', color: '#95a5a6', marginTop: '10px' }}>DMルーム</div>
        <div style={{ flex: 1, overflowY: 'auto' }}>
          {rooms.map(room => (
            <div 
              key={room.id}
              onClick={() => { setCurrentRoomId(room.id); setIsSidebarOpen(false); }}
              style={{ padding: '15px 20px', cursor: 'pointer', backgroundColor: currentRoomId === room.id ? '#34495e' : 'transparent', fontSize: '14px' }}
            >
              👤 {getRoomDisplayName(room)}
            </div>
          ))}
        </div>
      </div>

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', backgroundColor: '#fff' }}>
        <div style={{ padding: '10px 15px', borderBottom: '1px solid #eee', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff' }}>
          <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} style={{ background: 'none', border: 'none', fontSize: '20px', cursor: 'pointer' }}>☰</button>
          <span style={{ fontWeight: 'bold' }}>
            {currentRoomId ? getRoomDisplayName(rooms.find(r => r.id === currentRoomId)!) : '全体チャット'}
          </span>
          <button onClick={() => { setActiveTab('settings'); setShowSettings(true); }} style={{ background: 'none', border: 'none', color: '#4A90E2', cursor: 'pointer' }}>設定</button>
        </div>

        <div ref={scrollRef} style={{ flex: 1, overflowY: 'auto', padding: '15px', display: 'flex', flexDirection: 'column', gap: '15px' }}>
          {messages.map((m) => {
            const isMine = m.sender_id === myId;
            const parentMsg = messages.find(p => p.id === m.parent_id);
            return (
              <div key={`msg-${m.id}`} style={{ alignSelf: isMine ? 'flex-end' : 'flex-start', maxWidth: '85%' }}>
                {!isMine && (
                  <div style={{ fontSize: '11px', color: '#888', marginBottom: '2px', display: 'flex', gap: '8px' }}>
                    <span>{m.sender_name}</span>
                    {!currentRoomId && <span onClick={() => startDM(m.sender_id, m.sender_name)} style={{ color: '#4A90E2', cursor: 'pointer' }}>[DMを送る]</span>}
                  </div>
                )}
                {parentMsg && (
                  <div style={{ fontSize: '11px', background: '#f8f9fa', padding: '5px 10px', borderRadius: '10px 10px 0 0', border: '1px solid #eee', color: '#666', marginBottom: '-5px' }}>
                    <small>↩ {parentMsg.sender_name}: {parentMsg.content.substring(0, 15)}...</small>
                  </div>
                )}
                <div style={{ backgroundColor: isMine ? '#4A90E2' : '#f0f0f0', padding: '10px 14px', borderRadius: '18px', color: isMine ? '#fff' : '#000' }}>
                  {m.image_url && <img src={m.image_url} alt="posted" style={{ maxWidth: '100%', borderRadius: '10px', display: 'block', marginBottom: '5px' }} />}
                  <div style={{ wordBreak: 'break-all' }}>{m.content}</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '6px' }}>
                    {Object.entries(m.reactions || {}).map(([emoji, ids]: [string, any]) => (
                      <div key={emoji} onClick={() => handleReaction(m.id, m.reactions, emoji)} style={{ fontSize: '12px', background: ids.includes(myId) ? 'rgba(255,255,255,0.3)' : 'rgba(0,0,0,0.05)', padding: '2px 6px', borderRadius: '10px', cursor: 'pointer' }}>
                        {emoji} {ids.length}
                      </div>
                    ))}
                    <button onClick={() => { const e = prompt('絵文字？'); if(e) handleReaction(m.id, m.reactions, e); }} style={{ border: 'none', background: 'none', cursor: 'pointer' }}>☺︎</button>
                    <button onClick={() => setReplyTarget(m)} style={{ border: 'none', background: 'none', cursor: 'pointer', marginLeft: '5px' }}>↩</button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div style={{ padding: '10px', borderTop: '1px solid #eee', paddingBottom: 'calc(10px + env(safe-area-inset-bottom))' }}>
          {replyTarget && (
            <div style={{ fontSize: '12px', padding: '5px 10px', background: '#f8f9fa', borderRadius: '10px', marginBottom: '8px', display: 'flex', justifyContent: 'space-between' }}>
              <span>返信先: <strong>{replyTarget.sender_name}</strong></span>
              <button onClick={() => setReplyTarget(null)} style={{ border: 'none', background: 'none', color: '#ff4d4f' }}>✕</button>
            </div>
          )}
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <button onClick={() => fileInputRef.current?.click()} style={{ fontSize: '20px', color: '#4A90E2', background: 'none', border: 'none', cursor: 'pointer' }}>＋</button>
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
            <input 
              value={input} 
              onChange={(e) => setInput(e.target.value)} 
              onKeyDown={(e) => { if(e.key === 'Enter' && !e.nativeEvent.isComposing) handleSend(); }} 
              placeholder="メッセージを入力" 
              style={{ flex: 1, padding: '12px 15px', borderRadius: '20px', border: '1px solid #ddd', outline: 'none' }} 
            />
            <button onClick={() => handleSend()} style={{ backgroundColor: '#4A90E2', color: '#fff', border: 'none', width: '40px', height: '40px', borderRadius: '50%', cursor: 'pointer' }}>▲</button>
          </div>
        </div>
      </div>
    </div>
  );
}