'use client';

import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuth } from './AuthProvider';
import { triggerDataRefresh } from '@/lib/events';
import { showToast } from '@/components/feedback/Toast';
import { invalidateAppQueries } from '@/providers/QueryProvider';

interface SocketContextType {
  socket: Socket | null;
  isConnected: boolean;
  joinGroup: (groupId: string) => void;
  leaveGroup: (groupId: string) => void;
}

const SocketContext = createContext<SocketContextType>({
  socket: null,
  isConnected: false,
  joinGroup: () => {},
  leaveGroup: () => {},
});

export function useSocket() {
  return useContext(SocketContext);
}

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const { user, profile, session } = useAuth();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const socketRef = useRef<Socket | null>(null);

  const activeUserId = user?.id || profile?.id;

  useEffect(() => {
    const accessToken = session?.access_token;
    // Wait until both user identity and JWT token exist, and skip if browser is offline
    if (
      !activeUserId ||
      !accessToken ||
      (typeof navigator !== 'undefined' && navigator.onLine === false)
    ) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
        setSocket(null);
        setIsConnected(false);
      }
      return;
    }

    let socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL;
    if (typeof window !== 'undefined') {
      const isLocal =
        window.location.hostname === 'localhost' ||
        window.location.hostname === '127.0.0.1';
      if (isLocal && window.location.port === '3000') {
        socketUrl = socketUrl || 'http://localhost:5000';
      } else if (
        window.location.port === '3000' &&
        process.env.NODE_ENV === 'development'
      ) {
        socketUrl = socketUrl || `http://${window.location.hostname}:5000`;
      } else {
        // On Vercel set NEXT_PUBLIC_SOCKET_URL; behind NGINX same-origin works automatically
        socketUrl = socketUrl || window.location.origin;
      }
    } else if (!socketUrl) {
      socketUrl = 'http://localhost:5000';
    }

    const s = io(socketUrl, {
      path: '/socket.io',
      transports: ['polling', 'websocket'],
      reconnectionAttempts: 3,
      reconnectionDelay: 2500,
      reconnectionDelayMax: 12000,
      timeout: 8000,
      auth: {
        token: accessToken,
      },
    });

    s.on('connect', () => {
      setIsConnected(true);
      s.emit('join:user', activeUserId);
    });

    s.on('disconnect', () => {
      setIsConnected(false);
    });

    s.on('connect_error', () => {
      setIsConnected(false);
    });

    // Real-time notification handler
    s.on('notification', (data: any) => {
      triggerDataRefresh({ type: 'notification', data });
      if (data?.title || data?.message) {
        const text = `${data.title ? `${data.title}: ` : ''}${data.message || 'New update'}`;
        showToast(text, data?.type?.includes('CONFIRMED') ? 'success' : 'info');
      }
      void invalidateAppQueries();
    });

    // Real-time expense updates
    s.on('expense:created', (data: any) => {
      triggerDataRefresh({ type: 'expense', data });
    });

    s.on('expense:updated', (data: any) => {
      triggerDataRefresh({ type: 'expense', data });
    });

    s.on('expense:deleted', (data: any) => {
      triggerDataRefresh({ type: 'expense', data });
    });

    // Real-time settlement updates
    s.on('settlement:created', (data: any) => {
      triggerDataRefresh({ type: 'settlement', data });
    });

    s.on('settlement:confirmed', (data: any) => {
      triggerDataRefresh({ type: 'settlement', data });
      void invalidateAppQueries();
      showToast('Settlement confirmed and balance reconciled', 'success');
    });

    // Real-time group updates
    s.on('group:updated', (data: any) => {
      triggerDataRefresh({ type: 'group', data });
    });

    socketRef.current = s;
    setSocket(s);

    return () => {
      s.disconnect();
      socketRef.current = null;
      setSocket(null);
      setIsConnected(false);
    };
  }, [activeUserId, session?.access_token]);

  const joinGroup = useCallback((groupId: string) => {
    if (socketRef.current?.connected && groupId) {
      socketRef.current.emit('join:group', groupId);
    }
  }, []);

  const leaveGroup = useCallback((groupId: string) => {
    if (socketRef.current?.connected && groupId) {
      socketRef.current.emit('leave:group', groupId);
    }
  }, []);

  return (
    <SocketContext.Provider value={{ socket, isConnected, joinGroup, leaveGroup }}>
      {children}
    </SocketContext.Provider>
  );
}
