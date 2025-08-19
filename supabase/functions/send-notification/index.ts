import { serve } from 'https://deno.land/std@0.177.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
}

interface NotificationData {
  recipient_type: 'admin' | 'store' | 'customer';
  recipient_id?: string | null;
  title: string;
  message: string;
  order_id?: string | null;
  metadata?: {
    type?: string;
    order_code?: string;
    customer_name?: string;
    store_name?: string;
    priority?: 'low' | 'medium' | 'high';
  };
}

interface OrderEventData {
  order_id: string;
  order_code: string;
  customer_id?: string;
  customer_name?: string;
  customer_phone?: string;
  store_id?: string;
  store_name?: string;
  event_type: 'new_order' | 'order_assigned' | 'store_rejected' | 'store_confirmed' | 'order_delivered' | 'order_returned' | 'division_completed';
  additional_data?: any;
}

serve(async (req) => {
  // Handle CORS
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const url = new URL(req.url);
    const endpoint = url.pathname.split('/').pop();

    // Direct notification endpoint
    if (req.method === 'POST' && endpoint === 'send-notification') {
      const notificationData: NotificationData = await req.json();
      
      const result = await sendNotification(supabaseClient, notificationData);
      
      return new Response(
        JSON.stringify({ success: result }),
        { 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: result ? 200 : 500
        }
      )
    }

    // Order-based notification endpoint
    if (req.method === 'POST' && endpoint === 'order-notification') {
      const orderEventData: OrderEventData = await req.json();
      
      const result = await sendOrderNotifications(supabaseClient, orderEventData);
      
      return new Response(
        JSON.stringify({ success: result }),
        { 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: result ? 200 : 500
        }
      )
    }

    return new Response(
      JSON.stringify({ error: 'Invalid endpoint' }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 404
      }
    )

  } catch (error) {
    console.error('❌ Error in notification function:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500
      }
    )
  }
})

async function sendNotification(supabaseClient: any, data: NotificationData): Promise<boolean> {
  try {
    console.log('📤 Sending notification:', data);

    const { error } = await supabaseClient
      .from('notifications')
      .insert({
        recipient_type: data.recipient_type,
        recipient_id: data.recipient_id,
        title: data.title,
        message: data.message,
        order_id: data.order_id,
        is_read: false,
        metadata: data.metadata,
        created_at: new Date().toISOString()
      });

    if (error) {
      console.error('❌ Failed to insert notification:', error);
      return false;
    }

    console.log('✅ Notification sent successfully');
    return true;
  } catch (error) {
    console.error('❌ Error sending notification:', error);
    return false;
  }
}

async function sendOrderNotifications(supabaseClient: any, orderEvent: OrderEventData): Promise<boolean> {
  try {
    console.log('📤 Processing order notifications for event:', orderEvent.event_type);

    let notifications: NotificationData[] = [];

    switch (orderEvent.event_type) {
      case 'new_order':
        // إشعار للمدير عند وصول طلب جديد
        notifications.push({
          recipient_type: 'admin',
          title: '🆕 طلب جديد وصل!',
          message: `طلب جديد ${orderEvent.order_code} من العميل ${orderEvent.customer_name || 'غير محدد'}`,
          order_id: orderEvent.order_id,
          metadata: {
            type: 'new_order',
            order_code: orderEvent.order_code,
            customer_name: orderEvent.customer_name,
            priority: 'high'
          }
        });
        break;

      case 'order_assigned':
        // إشعار للمتجر عند تخصيص الطلب له
        if (orderEvent.store_id) {
          notifications.push({
            recipient_type: 'store',
            recipient_id: orderEvent.store_id,
            title: '📋 طلب جديد مخصص لك',
            message: `تم تخصيص الطلب ${orderEvent.order_code} لمتجرك`,
            order_id: orderEvent.order_id,
            metadata: {
              type: 'order_assigned',
              order_code: orderEvent.order_code,
              customer_name: orderEvent.customer_name,
              priority: 'high'
            }
          });
        }

        // إشعار للعميل عند تخصيص الطلب
        if (orderEvent.customer_phone) {
          notifications.push({
            recipient_type: 'customer',
            recipient_id: orderEvent.customer_phone,
            title: '✅ تم قبول طلبك',
            message: `تم تخصيص طلبك ${orderEvent.order_code} للمتجر ${orderEvent.store_name || 'أحد المتاجر'}`,
            order_id: orderEvent.order_id,
            metadata: {
              type: 'order_assigned',
              order_code: orderEvent.order_code,
              store_name: orderEvent.store_name,
              priority: 'medium'
            }
          });
        }
        break;

      case 'store_rejected':
        // إشعار للمدير عند رفض المتجر للطلب
        notifications.push({
          recipient_type: 'admin',
          title: '❌ رفض طلب من متجر',
          message: `رفض المتجر ${orderEvent.store_name || 'غير محدد'} الطلب ${orderEvent.order_code} - المنتج غير متوفر`,
          order_id: orderEvent.order_id,
          metadata: {
            type: 'store_rejected',
            order_code: orderEvent.order_code,
            store_name: orderEvent.store_name,
            priority: 'high'
          }
        });

        // إشعار للعميل عند رفض المتجر
        if (orderEvent.customer_phone) {
          notifications.push({
            recipient_type: 'customer',
            recipient_id: orderEvent.customer_phone,
            title: '😔 نعتذر عن عدم توفر المنتج',
            message: `نعتذر، المنتج في طلبك ${orderEvent.order_code} غير متوفر حالياً`,
            order_id: orderEvent.order_id,
            metadata: {
              type: 'store_rejected',
              order_code: orderEvent.order_code,
              priority: 'medium'
            }
          });
        }
        break;

      case 'store_confirmed':
        // إشعار للمدير عند تأكيد المتجر للطلب
        notifications.push({
          recipient_type: 'admin',
          title: '✅ تأكيد طلب من متجر',
          message: `أكد المتجر ${orderEvent.store_name || 'غير محدد'} توفر منتجات الطلب ${orderEvent.order_code}`,
          order_id: orderEvent.order_id,
          metadata: {
            type: 'store_confirmed',
            order_code: orderEvent.order_code,
            store_name: orderEvent.store_name,
            priority: 'medium'
          }
        });

        // إشعار للعميل عند تأكيد المتجر
        if (orderEvent.customer_phone) {
          notifications.push({
            recipient_type: 'customer',
            recipient_id: orderEvent.customer_phone,
            title: '🎉 منتجاتك متوفرة!',
            message: `تم تأكيد توفر منتجات طلبك ${orderEvent.order_code} وسيتم التحضير قريباً`,
            order_id: orderEvent.order_id,
            metadata: {
              type: 'store_confirmed',
              order_code: orderEvent.order_code,
              priority: 'medium'
            }
          });
        }
        break;

      case 'order_delivered':
        // إشعار للمدير عند تسليم الطلب
        notifications.push({
          recipient_type: 'admin',
          title: '🚚 تم تسليم طلب',
          message: `تم تسليم الطلب ${orderEvent.order_code} بنجاح للعميل`,
          order_id: orderEvent.order_id,
          metadata: {
            type: 'order_delivered',
            order_code: orderEvent.order_code,
            priority: 'low'
          }
        });

        // إشعار للعميل عند تسليم الطلب
        if (orderEvent.customer_phone) {
          notifications.push({
            recipient_type: 'customer',
            recipient_id: orderEvent.customer_phone,
            title: '🎉 تم تسليم طلبك!',
            message: `تم تسليم طلبك ${orderEvent.order_code} بنجاح. شكراً لتسوقك معنا!`,
            order_id: orderEvent.order_id,
            metadata: {
              type: 'order_delivered',
              order_code: orderEvent.order_code,
              priority: 'low'
            }
          });
        }
        break;

      case 'order_returned':
        // إشعار للمدير عند استرجاع الطلب
        notifications.push({
          recipient_type: 'admin',
          title: '↩️ تم ��سترجاع طلب',
          message: `تم استرجاع الطلب ${orderEvent.order_code} من العميل`,
          order_id: orderEvent.order_id,
          metadata: {
            type: 'order_returned',
            order_code: orderEvent.order_code,
            priority: 'medium'
          }
        });

        // إشعار للعميل عند استرجاع الطلب
        if (orderEvent.customer_phone) {
          notifications.push({
            recipient_type: 'customer',
            recipient_id: orderEvent.customer_phone,
            title: '↩️ تم استرجاع طلبك',
            message: `تم استرجاع طلبك ${orderEvent.order_code} بنجاح`,
            order_id: orderEvent.order_id,
            metadata: {
              type: 'order_returned',
              order_code: orderEvent.order_code,
              priority: 'low'
            }
          });
        }
        break;

      case 'division_completed':
        // إشعار لجميع المتاجر عند إكمال التقسيم
        notifications.push({
          recipient_type: 'admin',
          title: '🎯 تم إكمال تقسيم الطلب',
          message: `جميع المتاجر أكدت توفر منتجاتها للطلب ${orderEvent.order_code} - الطلب جاهز للتسليم`,
          order_id: orderEvent.order_id,
          metadata: {
            type: 'division_completed',
            order_code: orderEvent.order_code,
            priority: 'high'
          }
        });

        // إشعار للعميل عند إكمال التقسيم
        if (orderEvent.customer_phone) {
          notifications.push({
            recipient_type: 'customer',
            recipient_id: orderEvent.customer_phone,
            title: '🚀 طلبك جاهز!',
            message: `تم تأكيد توفر جميع منتجات طلبك ${orderEvent.order_code} وسيتم التوصيل قريباً`,
            order_id: orderEvent.order_id,
            metadata: {
              type: 'division_completed',
              order_code: orderEvent.order_code,
              priority: 'high'
            }
          });
        }
        break;

      default:
        console.log('⚠️ Unknown order event type:', orderEvent.event_type);
        return false;
    }

    // Send all notifications
    console.log(`📤 Sending ${notifications.length} notifications`);
    const results = await Promise.all(
      notifications.map(notification => sendNotification(supabaseClient, notification))
    );

    const successCount = results.filter(result => result).length;
    console.log(`✅ Sent ${successCount}/${notifications.length} notifications successfully`);

    return successCount > 0;
  } catch (error) {
    console.error('❌ Error sending order notifications:', error);
    return false;
  }
}

// Helper function to send notification to all stores
async function notifyAllStores(supabaseClient: any, title: string, message: string, order_id: string): Promise<boolean> {
  try {
    const { data: stores, error } = await supabaseClient
      .from('stores')
      .select('id, name');

    if (error || !stores || stores.length === 0) {
      console.log('⚠️ No stores found to notify');
      return false;
    }

    const notifications = stores.map(store => ({
      recipient_type: 'store' as const,
      recipient_id: store.id,
      title: title,
      message: message,
      order_id: order_id,
      metadata: {
        type: 'broadcast',
        store_name: store.name,
        priority: 'medium' as const
      }
    }));

    const results = await Promise.all(
      notifications.map(notification => sendNotification(supabaseClient, notification))
    );

    const successCount = results.filter(result => result).length;
    console.log(`📢 Broadcast sent to ${successCount}/${stores.length} stores`);

    return successCount > 0;
  } catch (error) {
    console.error('❌ Error broadcasting to stores:', error);
    return false;
  }
}
