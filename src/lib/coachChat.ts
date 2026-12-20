// In-memory store for the coach conversation, so it survives switching tabs.
// Not saved to disk: closing the app starts a fresh chat.
import type { ChatTurn } from '@/lib/ai';

export type Msg = ChatTurn & { id: string; error?: boolean };

let messages: Msg[] = [];
let counter = 0;

export const getChat = () => messages;
export const setChat = (next: Msg[]) => {
  messages = next;
};
export const nextMsgId = () => `m${++counter}`;
