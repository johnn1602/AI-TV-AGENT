/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenAI } from "@google/genai";
import { Send, RotateCcw, Monitor, Bot, User, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { SYSTEM_PROMPT } from './systemPrompt';

// Initialize Gemini API
const genAI = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

interface Message {
  role: 'user' | 'ai';
  content: string;
  parts?: {
    profile?: string;
    agent?: string;
    text?: string;
  };
}

const INITIAL_AI_MESSAGE: Message = {
  role: 'ai',
  content: `[ПРОФАЙЛ]
Цель покупки: пусто
Размер диагонали: пусто
Бюджет: пусто
Для чего нужен ТВ: пусто
Комната установки: пусто
Предпочтения бренда: пусто
Готовность купить: 0
Возражения: пусто

[СЛЕДУЮЩИЙ АГЕНТ]
Генератор вопросов

[ОТВЕТ ПОЛЬЗОВАТЕЛЮ]
Чтобы подобрать лучший телевизор именно под вашу задачу, задам пару быстрых вопросов.

Подскажите, телевизор выбираете для дома, офиса или в подарок?`,
  parts: {
    profile: `Цель покупки: пусто
Размер диагонали: пусто
Бюджет: пусто
Для чего нужен ТВ: пусто
Комната установки: пусто
Предпочтения бренда: пусто
Готовность купить: 0
Возражения: пусто`,
    agent: "Генератор вопросов",
    text: "Чтобы подобрать лучший телевизор именно под вашу задачу, задам пару быстрых вопросов.\n\nПодскажите, телевизор выбираете для дома, офиса или в подарок?"
  }
};

export default function App() {
  const [messages, setMessages] = useState<Message[]>([INITIAL_AI_MESSAGE]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const parseAIResponse = (content: string) => {
    const profileMatch = content.match(/\[ПРОФАЙЛ\]([\s\S]*?)\[СЛЕДУЮЩИЙ АГЕНТ\]/);
    const agentMatch = content.match(/\[СЛЕДУЮЩИЙ АГЕНТ\]([\s\S]*?)\[ОТВЕТ ПОЛЬЗОВАТЕЛЮ\]/);
    const textMatch = content.match(/\[ОТВЕТ ПОЛЬЗОВАТЕЛЮ\]([\s\S]*)$/);

    return {
      profile: profileMatch ? profileMatch[1].trim() : undefined,
      agent: agentMatch ? agentMatch[1].trim() : undefined,
      text: textMatch ? textMatch[1].trim() : content.trim()
    };
  };

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage: Message = { role: 'user', content: input };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const historyItems = messages.slice(1).map(msg => ({
        role: msg.role === 'user' ? 'user' : 'model' as const,
        parts: [{ text: msg.content }]
      }));

      const model = genAI.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: [
          ...historyItems,
          { role: 'user', parts: [{ text: input }] }
        ],
        config: {
          systemInstruction: SYSTEM_PROMPT,
          temperature: 0.7,
        }
      });

      const response = await model;
      const responseText = response.text || "Ошибка получения ответа";
      
      const aiMessage: Message = {
        role: 'ai',
        content: responseText,
        parts: parseAIResponse(responseText)
      };

      setMessages(prev => [...prev, aiMessage]);
    } catch (error) {
      console.error("AI Error:", error);
      setMessages(prev => [...prev, { 
        role: 'ai', 
        content: "[ОШИБКА] Произошла ошибка. Попробуйте еще раз.",
        parts: { text: "Произошла ошибка при обращении к AI. Попробуйте отправить сообщение снова." }
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const resetChat = () => {
    setMessages([INITIAL_AI_MESSAGE]);
    setInput('');
  };

  const lastAiMessage = [...messages].reverse().find(m => m.role === 'ai');
  const profileLines = lastAiMessage?.parts?.profile?.split('\n') || [];

  return (
    <div className="h-screen flex flex-col bg-[#0f0f10] text-[#e4e4e7] overflow-hidden">
      {/* Header */}
      <header className="h-16 border-b border-[#27272a] flex items-center justify-between px-6 bg-[#0f0f10]/80 shrink-0">
        <div className="text-[#d4a373] font-bold text-xl tracking-tighter">TV AGENT v1.0</div>
        {lastAiMessage && (
          <div className="flex items-center gap-2 text-xs text-[#a1a1aa] font-medium uppercase tracking-widest hidden sm:flex">
            <div className="w-2 h-2 bg-[#10b981] rounded-full animate-pulse"></div>
            {lastAiMessage.parts?.agent || 'Активен'}
          </div>
        )}
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar */}
        <aside className="sidebar">
          <div className="sidebar-title">ПРОФИЛЬ КЛИЕНТА</div>
          {profileLines.length > 0 ? (
            profileLines.map((line, i) => {
              const [label, value] = line.split(':');
              return (
                <div key={i} className="profile-item">
                  <span className="profile-label">{label?.trim()}</span>
                  <span className="profile-value">{value?.trim() || 'пусто'}</span>
                </div>
              );
            })
          ) : (
            <div className="text-[#a1a1aa] text-xs italic">Загрузка данных...</div>
          )}
        </aside>

        {/* Chat Area */}
        <main className="chat-area">
          <div className="messages-container scrollbar-thin">
            <AnimatePresence initial={false}>
              {messages.map((msg, index) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`message ${msg.role === 'user' ? 'user-message' : 'ai-message'}`}
                >
                  {msg.role === 'ai' && msg.parts ? (
                    <>
                      <div className="message-meta">
                        <div className="meta-tag uppercase tracking-tighter">
                          [ПРОФАЙЛ] : <span>Синхронизирован</span>
                        </div>
                        <div className="meta-tag uppercase tracking-tighter">
                          [СЛЕДУЮЩИЙ АГЕНТ] : <span>{msg.parts.agent || 'Инициализация'}</span>
                        </div>
                      </div>
                      <div className="whitespace-pre-wrap">{msg.parts.text}</div>
                    </>
                  ) : (
                    <div className="whitespace-pre-wrap">{msg.content}</div>
                  )}
                </motion.div>
              ))}
              {isLoading && (
                <div className="message ai-message italic text-[#a1a1aa] flex items-center gap-2">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  Думаю...
                </div>
              )}
            </AnimatePresence>
            <div ref={messagesEndRef} />
          </div>

          {/* Controls */}
          <div className="input-wrapper">
            <div className="flex gap-3">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleSend()}
                placeholder="Введите ваш ответ..."
                disabled={isLoading}
                className="flex-1 bg-[#0f0f10] border border-[#27272a] px-4 py-2 rounded-lg text-sm text-[#e4e4e7] focus:outline-none focus:border-[#d4a373] transition-colors"
              />
              <button
                onClick={handleSend}
                disabled={!input.trim() || isLoading}
                className="btn btn-primary"
              >
                ОТПРАВИТЬ
              </button>
              <button
                onClick={resetChat}
                className="btn btn-secondary"
                title="Начать сначала"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
