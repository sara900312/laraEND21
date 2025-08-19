self.addEventListener('push', e => {
  console.log('🔔 Push notification received:', e);

  let data = {};
  if (e.data) {
    try {
      data = e.data.json();
      console.log('📦 Push data:', data);
    } catch (error) {
      console.error('❌ Error parsing push data:', error);
      data = { title: 'إشعار جديد', message: 'لديك إشعار جديد' };
    }
  }

  // Determine notification type and icon
  const notificationType = determineNotificationType(data.title || '', data.message || '');
  const notificationIcon = getNotificationIcon(notificationType);

  const title = `${notificationIcon} ${data.title || 'إشعار جديد'}`;
  const options = {
    body: data.message || 'لديك إشعار جديد',
    icon: '/favicon.ico',
    badge: '/favicon.ico',
    image: data.image_url,
    data: {
      url: getNotificationUrl(data),
      orderId: data.order_id,
      type: notificationType,
      timestamp: Date.now(),
      userId: data.recipient_id,
      userType: data.recipient_type
    },
    tag: data.order_id ? `order-${data.order_id}` : `general-${Date.now()}`,
    requireInteraction: shouldRequireInteraction(notificationType),
    actions: getNotificationActions(notificationType),
    silent: false,
    vibrate: getVibrationPattern(notificationType)
  };

  console.log('📢 Showing notification:', title, options);

  e.waitUntil(
    self.registration.showNotification(title, options)
  );
});

// Helper functions for notification handling
function determineNotificationType(title, message) {
  if (title.includes('طلب جديد') || message.includes('طلب جديد')) {
    return 'new_order';
  }
  if (title.includes('تم تخصيص') || message.includes('تم تخصيص')) {
    return 'order_assigned';
  }
  if (title.includes('رفض') || message.includes('رفض') || message.includes('غير متوفر')) {
    return 'store_rejected';
  }
  if (title.includes('متوفر') || message.includes('متوفر') || title.includes('تأكيد')) {
    return 'store_confirmed';
  }
  if (title.includes('تم التسليم') || message.includes('تم التسليم')) {
    return 'order_delivered';
  }
  if (title.includes('مسترجع') || message.includes('مسترجع')) {
    return 'order_returned';
  }
  if (title.includes('جاهز للتسليم') || message.includes('جاهز للتسليم')) {
    return 'division_completed';
  }
  return 'system_alert';
}

function getNotificationIcon(type) {
  const icons = {
    new_order: '🆕',
    order_assigned: '📋',
    store_rejected: '❌',
    store_confirmed: '✅',
    order_delivered: '🚚',
    order_returned: '↩️',
    division_completed: '🎯',
    system_alert: '⚠️'
  };
  return icons[type] || '📢';
}

function getNotificationUrl(data) {
  if (data.order_id) {
    if (data.recipient_type === 'admin') {
      return `/admin?orderId=${data.order_id}`;
    } else if (data.recipient_type === 'store') {
      return `/store?orderId=${data.order_id}`;
    } else if (data.recipient_type === 'customer') {
      return `/order/${data.order_id}`;
    }
  }
  return data.url || '/';
}

function shouldRequireInteraction(type) {
  // High priority notifications require interaction
  return ['new_order', 'store_rejected', 'order_delivered'].includes(type);
}

function getNotificationActions(type) {
  const baseActions = [
    {
      action: 'view',
      title: 'عرض',
      icon: '/favicon.ico'
    },
    {
      action: 'dismiss',
      title: 'إغلاق'
    }
  ];

  // Add specific actions based on notification type
  if (type === 'new_order') {
    return [
      {
        action: 'view',
        title: 'عرض الطلب',
        icon: '/favicon.ico'
      },
      {
        action: 'assign',
        title: 'تخصيص سريع',
        icon: '/favicon.ico'
      },
      ...baseActions.slice(1)
    ];
  }

  if (type === 'store_confirmed' || type === 'store_rejected') {
    return [
      {
        action: 'view',
        title: 'عرض التفاصيل',
        icon: '/favicon.ico'
      },
      {
        action: 'notify_customer',
        title: 'إشعار العميل',
        icon: '/favicon.ico'
      },
      ...baseActions.slice(1)
    ];
  }

  return baseActions;
}

function getVibrationPattern(type) {
  const patterns = {
    new_order: [200, 100, 200, 100, 200],
    store_rejected: [100, 50, 100, 50, 100, 50, 100],
    store_confirmed: [150, 100, 150],
    order_delivered: [300, 200, 300],
    system_alert: [100, 50, 100, 50, 100, 50, 100, 50, 100]
  };
  return patterns[type] || [200, 100, 200];
}

self.addEventListener('notificationclick', e => {
  console.log('🖱️ Notification clicked:', e);
  console.log('📊 Action:', e.action);
  console.log('📦 Notification data:', e.notification.data);

  e.notification.close();

  // Handle dismiss action
  if (e.action === 'dismiss') {
    console.log('❌ Notification dismissed');
    return;
  }

  // Handle specific actions
  if (e.action === 'assign' && e.notification.data?.orderId) {
    console.log('⚡ Quick assign action triggered');
    e.waitUntil(handleQuickAssign(e.notification.data.orderId));
    return;
  }

  if (e.action === 'notify_customer' && e.notification.data?.orderId) {
    console.log('📱 Notify customer action triggered');
    e.waitUntil(handleNotifyCustomer(e.notification.data.orderId));
    return;
  }

  // Handle default view action
  const urlToOpen = e.notification.data?.url || '/';
  console.log('🌐 Opening URL:', urlToOpen);

  e.waitUntil(
    clients.matchAll({
      type: 'window',
      includeUncontrolled: true
    }).then(windowClients => {
      // Try to find existing window with the app
      for (let i = 0; i < windowClients.length; i++) {
        const client = windowClients[i];
        if (client.url.includes(window.location.origin) && 'focus' in client) {
          console.log('🔍 Found existing window, focusing and navigating');
          // Send message to existing window to navigate
          client.postMessage({
            type: 'NAVIGATE',
            url: urlToOpen,
            notificationData: e.notification.data
          });
          return client.focus();
        }
      }

      // If no existing window found, open a new one
      console.log('🆕 Opening new window');
      if (clients.openWindow) {
        return clients.openWindow(urlToOpen);
      }
    })
  );
});

// Handle quick assign action
async function handleQuickAssign(orderId) {
  try {
    console.log('⚡ Executing quick assign for order:', orderId);

    // You can implement quick assign logic here
    // For now, just open the admin dashboard with the order
    const url = `/admin?orderId=${orderId}&action=assign`;

    const windowClients = await clients.matchAll({ type: 'window' });
    if (windowClients.length > 0) {
      windowClients[0].postMessage({
        type: 'QUICK_ASSIGN',
        orderId: orderId
      });
      await windowClients[0].focus();
    } else {
      await clients.openWindow(url);
    }
  } catch (error) {
    console.error('❌ Error in quick assign:', error);
  }
}

// Handle notify customer action
async function handleNotifyCustomer(orderId) {
  try {
    console.log('📱 Executing notify customer for order:', orderId);

    const url = `/admin?orderId=${orderId}&action=notify_customer`;

    const windowClients = await clients.matchAll({ type: 'window' });
    if (windowClients.length > 0) {
      windowClients[0].postMessage({
        type: 'NOTIFY_CUSTOMER',
        orderId: orderId
      });
      await windowClients[0].focus();
    } else {
      await clients.openWindow(url);
    }
  } catch (error) {
    console.error('❌ Error in notify customer:', error);
  }
}

self.addEventListener('notificationclose', e => {
  console.log('Notification closed:', e);
});

// Handle service worker activation
self.addEventListener('activate', event => {
  console.log('Service Worker activated');
  event.waitUntil(self.clients.claim());
});

// Handle service worker installation
self.addEventListener('install', event => {
  console.log('Service Worker installed');
  self.skipWaiting();
});
