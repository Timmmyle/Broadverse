import type { PlayerLineKey } from "./lines";
import type { PlayerRole, WerewolfPlayer } from "./types";

export interface Meaning {
  key: PlayerLineKey | "chat";
  targetId?: string;
  role?: PlayerRole;
}

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D");
const hasWord = (text: string, word: string) =>
  !!word && ` ${text.replace(/[^\p{L}\p{N}]+/gu, " ")} `.includes(` ${word.replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `);

const ME = "(toi|minh|tao|tui|em|to)";
const ROLE_WORDS: [PlayerRole, string][] = [["SEER", "tien tri"], ["BODYGUARD", "bao ve"]];

/** Tìm người được nhắc tên: đúng dấu trước, rồi mới tới không dấu. Chấp nhận gọi bằng từ cuối của tên. */
export function findTarget(text: string, others: WerewolfPlayer[]): WerewolfPlayer | undefined {
  const clean = text.replace(/bảo vệ/gi, " ");
  const low = plain(clean).toLowerCase().replace(/bao (ve|gio|nhieu)|dam bao/g, " ");
  const lastWord = (p: WerewolfPlayer) => p.username.trim().split(/\s+/).at(-1) ?? "";
  const unique = others.filter((p) => lastWord(p).length > 1 && others.filter((o) => lastWord(o) === lastWord(p)).length === 1);
  return (
    others.find((p) => hasWord(clean.toLowerCase(), p.username.toLowerCase())) ??
    unique.find((p) => hasWord(clean, lastWord(p))) ??
    unique.find((p) => hasWord(clean, plain(lastWord(p)))) ??
    // Chỉ đoán tên không dấu khi cả câu gõ không dấu, để "hả" không thành "Hà"
    (plain(text) === text ? others.find((p) => hasWord(low, plain(p.username).toLowerCase())) ?? unique.find((p) => hasWord(low, plain(lastWord(p)).toLowerCase())) : undefined)
  );
}

/** Đoán ý câu gõ tự do theo từ khóa, để bot biết đường đáp và để vẽ mũi tên nghi ngờ. */
export function understand(text: string, meId: string, players: WerewolfPlayer[]): Meaning {
  const low = plain(text).toLowerCase();
  const target = findTarget(text, players.filter((p) => p.alive && p.id !== meId));
  const targetId = target?.id;

  if (new RegExp(`${ME} (da |vua |cung )?bi (soi )?(danh dau|nham)`).test(low)) return { key: "mark" };
  if (targetId) {
    if (new RegExp(`${ME} (moi )?la tien tri|${ME} (da |vua )?soi `).test(low)) {
      return { key: /khong phai( la)? soi|la dan|sach/.test(low) ? "seerClear" : "seer", targetId };
    }
    if (/dung (treo|vote)|khong phai( la)? soi|la dan|sach|(^|[^g]) ?tin /.test(low) && !/khong tin|dung tin|sao tin/.test(low)) return { key: "trust", targetId };
    if (/treo|vote|bo phieu|chot/.test(low)) return { key: "call", targetId };
    if (/nghi ai|nghi sao|y kien|thay sao/.test(low)) return { key: "askWho", targetId };
    if (/im |im$|im\?|lan roi|dau roi|noi gi/.test(low)) return { key: "ask", targetId };
    return { key: /nghi|soi|xao|lao|ky|la|khong tin|dung tin|doi/.test(low) ? "accuse" : "askWho", targetId };
  }
  for (const [role, words] of ROLE_WORDS) {
    if (new RegExp(`${ME} (moi )?la ${words}`).test(low)) return { key: "claim", role };
  }
  if (/khong phai( la)? (toi|minh|tao|tui|em|soi)|oan|la dan/.test(low)) return { key: "deny" };
  if (/chua (chac|biet)|khong biet/.test(low)) return { key: "unsure" };
  return { key: "chat" };
}
