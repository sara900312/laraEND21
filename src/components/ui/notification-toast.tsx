import React, { useState, useEffect } from 'react';
import { X, Eye, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { formatDistanceToNow } from 'date-fns';
import { ar } from 'date-fns/locale';

interface NotificationToastProps {
  id: string;
  title: string;
  message: string;
  order_id?: string | null;
  type?: string;
  duration?: number;
  onDismiss?: (id: string) => void;
  onView?: (id: string, orderId?: string) => void;
  onMarkAsRead?: (id: string) => void;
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

const NOTIFICATION_STYLES = {
  new_order: 'border-green-200 bg-green-50 text-green-800',
  order_assigned: 'border-blue-200 bg-blue-50 text-blue-800',
  store_rejected: 'border-red-200 bg-red-50 text-red-800',
  store_confirmed: 'border-green-200 bg-green-50 text-green-800',
  order_delivered: 'border-purple-200 bg-purple-50 text-purple-800',
  order_returned: 'border-orange-200 bg-orange-50 text-orange-800',
  division_completed: 'border-teal-200 bg-teal-50 text-teal-800',
  system_alert: 'border-yellow-200 bg-yellow-50 text-yellow-800'
};

export function NotificationToast({
  id,
  title,
  message,
  order_id,
  type = 'system_alert',
  duration = 8000,
  onDismiss,
  onView,
  onMarkAsRead
}: NotificationToastProps) {
  const [isVisible, setIsVisible] = useState(true);
  const [progress, setProgress] = useState(100);

  useEffect(() => {
    if (duration <= 0) return;

    const interval = setInterval(() => {
      setProgress((prev) => {
        const newProgress = prev - (100 / (duration / 100));
        if (newProgress <= 0) {
          handleDismiss();
          return 0;
        }
        return newProgress;
      });
    }, 100);

    return () => clearInterval(interval);
  }, [duration]);

  const handleDismiss = () => {
    setIsVisible(false);
    setTimeout(() => {
      onDismiss?.(id);
    }, 300);
  };

  const handleView = () => {
    onView?.(id, order_id || undefined);
    handleDismiss();
  };

  const handleMarkAsRead = () => {
    onMarkAsRead?.(id);
  };

  const getIcon = () => {
    return NOTIFICATION_ICONS[type as keyof typeof NOTIFICATION_ICONS] || '📢';
  };

  const getStyles = () => {
    return NOTIFICATION_STYLES[type as keyof typeof NOTIFICATION_STYLES] || 
           'border-gray-200 bg-gray-50 text-gray-800';
  };

  if (!isVisible) {
    return null;
  }

  return (
    <div
      className={`
        relative overflow-hidden rounded-lg border shadow-lg transition-all duration-300 ease-in-out
        ${isVisible ? 'translate-x-0 opacity-100' : 'translate-x-full opacity-0'}
        ${getStyles()}
        max-w-md w-full pointer-events-auto
      `}
      role="alert"
      aria-live="assertive"
    >
      {/* Progress bar */}
      {duration > 0 && (
        <div className="absolute top-0 left-0 h-1 bg-current opacity-30 transition-all duration-100 ease-linear"
             style={{ width: `${progress}%` }} />
      )}

      <div className="p-4">
        <div className="flex items-start gap-3">
          {/* Icon */}
          <div className="text-2xl flex-shrink-0 mt-0.5">
            {getIcon()}
          </div>

          {/* Content */}
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <h4 className="text-sm font-semibold leading-tight">
                {title}
              </h4>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleDismiss}
                className="h-6 w-6 p-0 hover:bg-current hover:bg-opacity-10 flex-shrink-0"
              >
                <X className="h-3 w-3" />
              </Button>
            </div>

            <p className="text-xs mt-1 leading-relaxed opacity-90">
              {message}
            </p>

            {/* Order badge */}
            {order_id && (
              <Badge variant="outline" className="mt-2 text-xs border-current text-current">
                طلب: {order_id.slice(0, 8)}...
              </Badge>
            )}

            {/* Actions */}
            <div className="flex items-center gap-2 mt-3">
              {order_id && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleView}
                  className="text-xs h-7 border-current text-current hover:bg-current hover:bg-opacity-10"
                >
                  <Eye className="h-3 w-3 mr-1" />
                  عرض
                </Button>
              )}
              
              <Button
                variant="ghost"
                size="sm"
                onClick={handleMarkAsRead}
                className="text-xs h-7 text-current hover:bg-current hover:bg-opacity-10"
              >
                <Check className="h-3 w-3 mr-1" />
                تم
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Toast container component
interface NotificationToastContainerProps {
  notifications: Array<{
    id: string;
    title: string;
    message: string;
    order_id?: string | null;
    type?: string;
    created_at: string;
  }>;
  onDismiss?: (id: string) => void;
  onView?: (id: string, orderId?: string) => void;
  onMarkAsRead?: (id: string) => void;
  position?: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left' | 'top-center' | 'bottom-center';
}

export function NotificationToastContainer({
  notifications,
  onDismiss,
  onView,
  onMarkAsRead,
  position = 'top-right'
}: NotificationToastContainerProps) {
  const getPositionClasses = () => {
    switch (position) {
      case 'top-left':
        return 'top-4 left-4';
      case 'top-right':
        return 'top-4 right-4';
      case 'bottom-left':
        return 'bottom-4 left-4';
      case 'bottom-right':
        return 'bottom-4 right-4';
      case 'top-center':
        return 'top-4 left-1/2 transform -translate-x-1/2';
      case 'bottom-center':
        return 'bottom-4 left-1/2 transform -translate-x-1/2';
      default:
        return 'top-4 right-4';
    }
  };

  const determineNotificationType = (title: string, message: string) => {
    if (title.includes('طلب جديد') || message.includes('طلب جديد')) return 'new_order';
    if (title.includes('تم تخصيص') || message.includes('تم تخصيص')) return 'order_assigned';
    if (title.includes('رفض') || message.includes('رفض')) return 'store_rejected';
    if (title.includes('متوفر') || message.includes('متوفر')) return 'store_confirmed';
    if (title.includes('تم التسليم') || message.includes('تم التسليم')) return 'order_delivered';
    if (title.includes('مسترجع') || message.includes('مسترجع')) return 'order_returned';
    if (title.includes('جاهز للتسليم') || message.includes('جاهز للتسليم')) return 'division_completed';
    return 'system_alert';
  };

  if (notifications.length === 0) {
    return null;
  }

  return (
    <div className={`fixed z-50 pointer-events-none ${getPositionClasses()}`}>
      <div className="space-y-3">
        {notifications.map((notification) => (
          <NotificationToast
            key={notification.id}
            id={notification.id}
            title={notification.title}
            message={notification.message}
            order_id={notification.order_id}
            type={determineNotificationType(notification.title, notification.message)}
            onDismiss={onDismiss}
            onView={onView}
            onMarkAsRead={onMarkAsRead}
            duration={8000}
          />
        ))}
      </div>
    </div>
  );
}

export default NotificationToast;
