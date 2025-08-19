import React, { useState, useEffect, useCallback } from 'react';
import { Bell, Check, X, Eye, Trash2, Settings, Volume2, VolumeX, TestTube2, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { realtimeNotificationService } from '@/services/realtimeNotificationService';
import { formatDistanceToNow } from 'date-fns';
import { ar } from 'date-fns/locale';
import { showTestNotification } from '@/utils/testNotificationHandler';

interface NotificationData {
  id: string;
  recipient_type: 'admin' | 'store' | 'customer';
  recipient_id: string | null;
  title: string;
  message: string;
  order_id?: string | null;
  is_read: boolean;
  created_at: string;
}

interface EnhancedNotificationBellProps {
  userType: 'admin' | 'store' | 'customer';
  userId?: string;
  className?: string;
}

const NOTIFICATION_ICONS = {
  new_order: '🆕',
  order_assigned: '📋',
  store_rejected: '❌',
  store_confirmed: '✅',
  order_delivered: '🚚',
  order_returned: '↩️',
  division_completed: '🎯',
  system_alert: '⚠️'
};

const NOTIFICATION_COLORS = {
  new_order: 'text-green-600 bg-green-50',
  order_assigned: 'text-blue-600 bg-blue-50',
  store_rejected: 'text-red-600 bg-red-50',
  store_confirmed: 'text-green-600 bg-green-50',
  order_delivered: 'text-purple-600 bg-purple-50',
  order_returned: 'text-orange-600 bg-orange-50',
  division_completed: 'text-teal-600 bg-teal-50',
  system_alert: 'text-yellow-600 bg-yellow-50'
};

export function EnhancedNotificationBell({ userType, userId, className }: EnhancedNotificationBellProps) {
  const [notifications, setNotifications] = useState<NotificationData[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [isInitialized, setIsInitialized] = useState(false);
  const [permissionStatus, setPermissionStatus] = useState<NotificationPermission>('default');

  // Define callback functions first
  const loadNotifications = useCallback(async () => {
    try {
      const notificationsData = await realtimeNotificationService.getNotificationHistory(userType, userId, 50);
      setNotifications(notificationsData);
    } catch (error) {
      console.error('❌ Error loading notifications:', error);
    }
  }, [userType, userId]);

  const loadUnreadCount = useCallback(async () => {
    try {
      const count = await realtimeNotificationService.getUnreadCount(userType, userId);
      setUnreadCount(count);
    } catch (error) {
      console.error('❌ Error loading unread count:', error);
    }
  }, [userType, userId]);

  // Initialize notification service
  useEffect(() => {
    const initializeNotifications = async () => {
      try {
        // Request notification permission
        const permission = await realtimeNotificationService.requestNotificationPermission();
        setPermissionStatus(permission);

        // Initialize realtime service
        await realtimeNotificationService.initializeForUser(userType, userId);
        setIsInitialized(true);

        // Load initial notifications
        await loadNotifications();
        await loadUnreadCount();

        console.log(`🔔 Notification system initialized for ${userType}${userId ? ` (${userId})` : ''}`);
      } catch (error) {
        console.error('❌ Failed to initialize notifications:', error);
      }
    };

    initializeNotifications();

    return () => {
      realtimeNotificationService.cleanup();
    };
  }, [userType, userId, loadNotifications, loadUnreadCount]);

  // Register notification callback
  useEffect(() => {
    if (!isInitialized) return;

    const handleNewNotification = (notification: NotificationData) => {
      console.log('🔔 New notification received:', notification);

      // Update notifications list
      setNotifications(prev => [notification, ...prev]);

      // Update unread count
      setUnreadCount(prev => prev + 1);

      // Play sound if enabled
      if (soundEnabled) {
        console.log('🔊 Sound is enabled for notifications');
      }
    };

    realtimeNotificationService.onNotification(userType, handleNewNotification);

    return () => {
      realtimeNotificationService.removeCallback(userType, handleNewNotification);
    };
  }, [userType, soundEnabled, isInitialized]);

  // Auto-refresh functionality
  useEffect(() => {
    if (!isInitialized) return;

    const interval = setInterval(() => {
      loadNotifications();
      loadUnreadCount();
      console.log('🔄 Auto-refreshed notifications');
    }, 30000); // Refresh every 30 seconds

    return () => clearInterval(interval);
  }, [isInitialized, loadNotifications, loadUnreadCount]);

  const handleMarkAsRead = async (notificationId: string) => {
    try {
      const success = await realtimeNotificationService.markAsRead(notificationId);
      if (success) {
        setNotifications(prev => 
          prev.map(n => n.id === notificationId ? { ...n, is_read: true } : n)
        );
        setUnreadCount(prev => Math.max(0, prev - 1));
      }
    } catch (error) {
      console.error('❌ Error marking notification as read:', error);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      const unreadNotifications = notifications.filter(n => !n.is_read);
      const promises = unreadNotifications.map(n => realtimeNotificationService.markAsRead(n.id));
      
      await Promise.all(promises);
      
      setNotifications(prev => 
        prev.map(n => ({ ...n, is_read: true }))
      );
      setUnreadCount(0);
    } catch (error) {
      console.error('❌ Error marking all notifications as read:', error);
    }
  };

  const showBrowserNotification = (title: string, message: string, type: string = 'test') => {
    if ('Notification' in window && Notification.permission === 'granted') {
      const icon = type === 'test' ? '🧪' : '📢';
      const browserNotification = new Notification(`${icon} ${title}`, {
        body: message,
        icon: '/favicon.ico',
        badge: '/favicon.ico',
        tag: `notification-${Date.now()}`,
        requireInteraction: false,
        data: {
          type: type,
          timestamp: Date.now()
        }
      });

      browserNotification.onclick = () => {
        window.focus();
        browserNotification.close();
      };

      // Auto-close after 5 seconds
      setTimeout(() => {
        browserNotification.close();
      }, 5000);

      console.log('🔔 Browser notification shown:', title);
      return true;
    } else {
      console.warn('⚠️ Browser notifications not permitted');
      return false;
    }
  };

  const handleTestNotification = async () => {
    try {
      const success = await realtimeNotificationService.testNotification(userType, userId);
      if (success) {
        console.log('✅ Test notification sent successfully');
        // Reload to see the test notification
        setTimeout(() => {
          loadNotifications();
          loadUnreadCount();
        }, 1000);
      }
    } catch (error) {
      console.error('��� Error sending test notification:', error);
    }
  };

  const determineNotificationType = (title: string, message: string) => {
    if (title.includes('طلب جد��د') || message.includes('طلب جديد')) return 'new_order';
    if (title.includes('تم تخصيص') || message.includes('تم تخصيص')) return 'order_assigned';
    if (title.includes('رفض') || message.includes('رفض')) return 'store_rejected';
    if (title.includes('متوفر') || message.includes('متوفر')) return 'store_confirmed';
    if (title.includes('تم التسليم') || message.includes('تم التسليم')) return 'order_delivered';
    if (title.includes('مسترجع') || message.includes('مسترجع')) return 'order_returned';
    if (title.includes('جاهز للتسليم') || message.includes('جاهز للتسليم')) return 'division_completed';
    return 'system_alert';
  };

  const getNotificationIcon = (notification: NotificationData) => {
    const type = determineNotificationType(notification.title, notification.message);
    return NOTIFICATION_ICONS[type] || '📢';
  };

  const getNotificationColor = (notification: NotificationData) => {
    const type = determineNotificationType(notification.title, notification.message);
    return NOTIFICATION_COLORS[type] || 'text-gray-600 bg-gray-50';
  };

  const getPermissionStatusText = (permission: NotificationPermission) => {
    switch (permission) {
      case 'granted': return '��� مفعل';
      case 'denied': return '❌ مرفوض';
      default: return '⏳ في الانتظار';
    }
  };

  const getUserTypeText = (type: 'admin' | 'store' | 'customer') => {
    switch (type) {
      case 'admin': return 'إشعارات المدير';
      case 'store': return 'إشعارات المتجر';
      case 'customer': return 'إشعارات العميل';
    }
  };

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={`relative ${className}`}
        >
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <Badge 
              variant="destructive" 
              className="absolute -top-2 -right-2 h-5 w-5 rounded-full p-0 flex items-center justify-center text-xs animate-pulse"
            >
              {unreadCount > 99 ? '99+' : unreadCount}
            </Badge>
          )}
          {!isInitialized && (
            <div className="absolute -top-1 -right-1 w-3 h-3 bg-yellow-400 rounded-full animate-pulse" />
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-96 p-0" align="end" side="bottom">
        <div className="p-4 border-b">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-lg">{getUserTypeText(userType)}</h3>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowSettings(!showSettings)}
                className="h-8 w-8 p-0"
              >
                <Settings className="h-4 w-4" />
              </Button>
              {unreadCount > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleMarkAllAsRead}
                  className="text-xs"
                >
                  تحديد الكل كمقروء
                </Button>
              )}
            </div>
          </div>
          
          {showSettings && (
            <Card className="mt-3">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">إعدادات ��لإشعارات</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <Label htmlFor="sound-toggle" className="text-sm">تفعيل الأصوات</Label>
                  <div className="flex items-center gap-2">
                    {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                    <Switch
                      id="sound-toggle"
                      checked={soundEnabled}
                      onCheckedChange={setSoundEnabled}
                    />
                  </div>
                </div>
                
                <Separator />
                
                <div className="space-y-2 text-sm text-muted-foreground">
                  <div>حالة النظام: {isInitialized ? '🟢 يعمل' : '🔴 متوقف'}</div>
                  <div>إذن الإشعارات: {getPermissionStatusText(permissionStatus)}</div>
                  <div>عدد الإشعارات: {notifications.length}</div>
                </div>
                
                <Separator />
                
                <div className="flex gap-2 flex-wrap">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleTestNotification}
                    className="text-xs flex items-center gap-1"
                  >
                    <TestTube2 className="h-3 w-3" />
                    اختبار إشعار
                  </Button>
                  <Button
                    variant="default"
                    size="sm"
                    onClick={async () => {
                      await showTestNotification(userType, userId, soundEnabled);
                      const testNotification = {
                        id: 'instant-' + Date.now(),
                        recipient_type: userType,
                        recipient_id: userId || null,
                        title: 'إشعار فوري',
                        message: `إشعار فوري للاختبار - ${new Date().toLocaleTimeString('ar')}`,
                        order_id: null,
                        is_read: false,
                        created_at: new Date().toISOString()
                      };
                      setNotifications(prev => [testNotification as any, ...prev]);
                      setUnreadCount(prev => prev + 1);
                    }}
                    className="text-xs flex items-center gap-1"
                  >
                    🔔 فوري
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      loadNotifications();
                      loadUnreadCount();
                    }}
                    className="text-xs"
                  >
                    <RefreshCw className="h-3 w-3" />
                    تحديث
                  </Button>
                  {unreadCount > 0 && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleMarkAllAsRead}
                      className="text-xs"
                    >
                      <Check className="h-3 w-3" />
                      تحديد الكل
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        <ScrollArea className="h-96">
          {notifications.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              <Bell className="h-12 w-12 mx-auto mb-2 opacity-50" />
              <p className="text-sm mb-2">لا توجد إشعارات</p>
              {isInitialized && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleTestNotification}
                  className="flex items-center gap-1"
                >
                  <TestTube2 className="h-3 w-3" />
                  إضافة إشعار تجريبي
                </Button>
              )}
            </div>
          ) : (
            <div className="divide-y">
              {notifications.map((notification) => (
                <div
                  key={notification.id}
                  className={`p-4 hover:bg-muted/50 transition-colors ${
                    !notification.is_read ? 'bg-blue-50/50 border-l-4 border-l-blue-500' : ''
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className={`text-lg p-2 rounded-full ${getNotificationColor(notification)}`}>
                      {getNotificationIcon(notification)}
                    </div>
                    
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <h4 className={`text-sm font-medium leading-tight ${
                          !notification.is_read ? 'text-foreground' : 'text-muted-foreground'
                        }`}>
                          {notification.title}
                        </h4>
                        <div className="flex items-center gap-1 shrink-0">
                          {!notification.is_read && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleMarkAsRead(notification.id)}
                              className="h-6 w-6 p-0 hover:bg-blue-100"
                            >
                              <Check className="h-3 w-3" />
                            </Button>
                          )}
                        </div>
                      </div>
                      
                      <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                        {notification.message}
                      </p>
                      
                      {notification.order_id && (
                        <Badge variant="outline" className="mt-2 text-xs">
                          طلب: {notification.order_id.slice(0, 8)}...
                        </Badge>
                      )}
                      
                      <div className="text-xs text-muted-foreground mt-2">
                        {formatDistanceToNow(new Date(notification.created_at), {
                          addSuffix: true,
                          locale: ar
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </ScrollArea>

        {notifications.length > 0 && (
          <div className="p-3 border-t bg-muted/30">
            <div className="text-xs text-center text-muted-foreground">
              {notifications.length} إشعار • {unreadCount} غير مقروء
            </div>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

export default EnhancedNotificationBell;
