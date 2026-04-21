import { useEffect, useRef, useState, useCallback } from 'react';

const WS_URL = 'ws://localhost:8000';

export function useWebSocket(channels = []) {
  const [messages, setMessages] = useState([]);
  const [connected, setConnected] = useState(false);
  const wsRef = useRef(null);
  const reconnectTimerRef = useRef(null);
  const channelsRef = useRef(channels);

  const connect = useCallback(() => {
    const clientId = `client-${Math.random().toString(36).substr(2, 9)}`;
    const ws = new WebSocket(`${WS_URL}/ws/${clientId}`);
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      // Subscribe to requested channels
      channelsRef.current.forEach((ch) => {
        ws.send(JSON.stringify({ subscribe: ch }));
      });
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        setMessages((prev) => [data, ...prev].slice(0, 200));
      } catch {}
    };

    ws.onclose = () => {
      setConnected(false);
      // Auto-reconnect after 3 seconds
      reconnectTimerRef.current = setTimeout(connect, 3000);
    };

    ws.onerror = () => {
      ws.close();
    };
  }, []);

  useEffect(() => {
    connect();
    return () => {
      clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) wsRef.current.close();
    };
  }, [connect]);

  const clearMessages = useCallback(() => setMessages([]), []);

  return { messages, connected, clearMessages };
}
