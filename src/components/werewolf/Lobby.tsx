"use client";

import { useState } from "react";
import { sound } from "@/lib/sound";
import { DISCUSSION_OPTIONS_MS, ROOM_SIZES, discussionTime, roomSize, wolfCount } from "@/lib/werewolf/constants";
import type { PlayerView } from "@/lib/werewolf/serializer";
import type { RoomAction, RoomActionData } from "./useWerewolfRoom";

const duration = (ms: number) => (ms < 60000 || ms % 60000 ? `${ms / 1000} giây` : `${ms / 60000} phút`);

interface Props {
  view: PlayerView;
  roomId?: string;
  meId: string;
  isHost: boolean;
  solo: boolean;
  act: (action: RoomAction, data?: RoomActionData) => Promise<boolean>;
}

export function Lobby({ view, roomId, meId, isHost, solo, act }: Props) {
  const [copied, setCopied] = useState(false);
  const me = view.players.find((p) => p.id === meId);
  const size = roomSize(view);
  const missing = size - view.players.length;
  const discussionMs = discussionTime(view);
  const link = `${window.location.origin}/ma-soi?joinRoom=${roomId}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      window.prompt("Sao chép link này rồi gửi cho bạn bè:", link);
      return;
    }
    sound.playCoin();
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="pane lobby">
      <div>
        <div className="big">{solo ? "Chơi với bot" : "Phòng chờ"}</div>
        <p>{solo ? `Bạn và ${missing} bot` : `${view.players.length}/${size} người đã vào`}, {wolfCount(size)} Sói{view.settings.bet > 0 && `, cược ${view.settings.bet} 🥚`}</p>
      </div>
      {!solo && <label>
        Gửi link này cho bạn bè
        <input readOnly value={link} onFocus={(e) => e.target.select()} />
      </label>}
      {!solo && <button onClick={copy}>{copied ? "Đã sao chép" : "Sao chép link"}</button>}
      {me && !solo && <button onClick={() => act("READY")}>{me.ready ? "Bỏ sẵn sàng" : "Sẵn sàng"}</button>}
      {isHost || solo ? (
        <>
          <label>
            Số người chơi
            <select value={size} onChange={(e) => act("SETTINGS", { size: Number(e.target.value) })}>
              {ROOM_SIZES.map((n) => <option key={n} value={n} disabled={n < view.players.length}>{n} người, {wolfCount(n)} Sói</option>)}
            </select>
          </label>
          <label>
            Thời gian thảo luận mỗi ngày
            <select value={discussionMs} onChange={(e) => act("SETTINGS", { discussionMs: Number(e.target.value) })}>
              {DISCUSSION_OPTIONS_MS.map((ms) => <option key={ms} value={ms}>{duration(ms)}</option>)}
            </select>
          </label>
          {missing > 0 && !solo && (
            <p>
              Còn thiếu {missing} người, bot sẽ vào thay.
              {view.settings.bet > 0 && " Trận có bot không tính cược, Trứng đã đặt được trả lại."}
            </p>
          )}
          <button className="primary" onClick={() => act("START")}>Bắt đầu</button>
        </>
      ) : (
        <p>Thảo luận mỗi ngày: {duration(discussionMs)}. Chờ chủ phòng bắt đầu.</p>
      )}
    </div>
  );
}
