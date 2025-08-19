import { supabase } from '@/integrations/supabase/client';
import { realtimeNotificationService } from './realtimeNotificationService';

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

export class EnhancedOrderNotificationService {
  private baseUrl: string;

  constructor() {
    this.baseUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1`;
  }

  /**
   * Send order-based notification through edge function
   */
  async sendOrderNotification(orderEvent: OrderEventData): Promise<boolean> {
    try {
      console.log('📤 Sending order notification:', orderEvent);

      const { data, error } = await supabase.functions.invoke('send-notification/order-notification', {
        body: orderEvent
      });

      if (error) {
        console.error('❌ Failed to send order notification:', error);
        return false;
      }

      console.log('✅ Order notification sent successfully:', data);
      return true;
    } catch (error) {
      console.error('❌ Exception sending order notification:', error);
      return false;
    }
  }

  /**
   * إشعار للمدير عند وصول طلب جديد
   */
  async notifyNewOrder(orderId: string, orderCode: string, customerName?: string): Promise<boolean> {
    return this.sendOrderNotification({
      order_id: orderId,
      order_code: orderCode,
      customer_name: customerName,
      event_type: 'new_order'
    });
  }

  /**
   * إشعار للمتجر عند تخصيص الطلب له
   */
  async notifyOrderAssigned(
    orderId: string, 
    orderCode: string, 
    storeId: string, 
    storeName?: string,
    customerName?: string,
    customerPhone?: string
  ): Promise<boolean> {
    return this.sendOrderNotification({
      order_id: orderId,
      order_code: orderCode,
      store_id: storeId,
      store_name: storeName,
      customer_name: customerName,
      customer_phone: customerPhone,
      event_type: 'order_assigned'
    });
  }

  /**
   * إشعار للمدير عند رفض المتجر للطلب
   */
  async notifyStoreRejected(
    orderId: string, 
    orderCode: string, 
    storeId: string, 
    storeName?: string,
    customerPhone?: string
  ): Promise<boolean> {
    return this.sendOrderNotification({
      order_id: orderId,
      order_code: orderCode,
      store_id: storeId,
      store_name: storeName,
      customer_phone: customerPhone,
      event_type: 'store_rejected'
    });
  }

  /**
   * إشعار للمدير عند تأكيد المتجر للطلب
   */
  async notifyStoreConfirmed(
    orderId: string, 
    orderCode: string, 
    storeId: string, 
    storeName?: string,
    customerPhone?: string
  ): Promise<boolean> {
    return this.sendOrderNotification({
      order_id: orderId,
      order_code: orderCode,
      store_id: storeId,
      store_name: storeName,
      customer_phone: customerPhone,
      event_type: 'store_confirmed'
    });
  }

  /**
   * إشعار للمدير عند تسليم الطلب
   */
  async notifyOrderDelivered(
    orderId: string, 
    orderCode: string,
    customerPhone?: string
  ): Promise<boolean> {
    return this.sendOrderNotification({
      order_id: orderId,
      order_code: orderCode,
      customer_phone: customerPhone,
      event_type: 'order_delivered'
    });
  }

  /**
   * إشعار للمدير عند استرجاع الطلب
   */
  async notifyOrderReturned(
    orderId: string, 
    orderCode: string,
    customerPhone?: string
  ): Promise<boolean> {
    return this.sendOrderNotification({
      order_id: orderId,
      order_code: orderCode,
      customer_phone: customerPhone,
      event_type: 'order_returned'
    });
  }

  /**
   * إشعار عند إكمال تقسيم الطلب (جميع المتاجر أكدت)
   */
  async notifyDivisionCompleted(
    orderId: string, 
    orderCode: string,
    customerPhone?: string
  ): Promise<boolean> {
    return this.sendOrderNotification({
      order_id: orderId,
      order_code: orderCode,
      customer_phone: customerPhone,
      event_type: 'division_completed'
    });
  }

  /**
   * Integration with store order responses
   */
  async handleStoreResponse(
    orderId: string,
    orderCode: string,
    storeId: string,
    storeName: string,
    response: 'available' | 'unavailable',
    customerPhone?: string
  ): Promise<boolean> {
    try {
      console.log(`📝 Handling store response: ${response} for order ${orderCode} from store ${storeName}`);

      if (response === 'available') {
        await this.notifyStoreConfirmed(orderId, orderCode, storeId, storeName, customerPhone);
      } else if (response === 'unavailable') {
        await this.notifyStoreRejected(orderId, orderCode, storeId, storeName, customerPhone);
      }

      // Check if all stores in a divided order have responded
      await this.checkDivisionCompletion(orderId, orderCode, customerPhone);

      return true;
    } catch (error) {
      console.error('❌ Error handling store response:', error);
      return false;
    }
  }

  /**
   * Check if divided order is completed (all stores confirmed)
   */
  async checkDivisionCompletion(orderId: string, orderCode: string, customerPhone?: string): Promise<void> {
    try {
      // Get all order divisions for this order
      const { data: divisions, error } = await supabase
        .from('order_divisions')
        .select('*, store_order_responses(*)')
        .eq('order_id', orderId);

      if (error || !divisions || divisions.length === 0) {
        console.log('⚠️ No divisions found for order:', orderId);
        return;
      }

      // Check if all divisions have been confirmed
      const allConfirmed = divisions.every(division => {
        const response = division.store_order_responses?.find(r => r.order_id === orderId && r.store_id === division.store_id);
        return response?.status === 'available';
      });

      if (allConfirmed && divisions.length > 1) {
        console.log('🎯 All stores confirmed for divided order:', orderCode);
        await this.notifyDivisionCompleted(orderId, orderCode, customerPhone);
      }
    } catch (error) {
      console.error('❌ Error checking division completion:', error);
    }
  }

  /**
   * Initialize the enhanced notification system
   */
  async initialize(userType: 'admin' | 'store' | 'customer', userId?: string): Promise<void> {
    try {
      await realtimeNotificationService.initializeForUser(userType, userId);
      console.log('🔔 Enhanced order notification service initialized');
    } catch (error) {
      console.error('❌ Failed to initialize enhanced order notification service:', error);
    }
  }

  /**
   * Test the notification system
   */
  async testNotifications(orderId: string, orderCode: string): Promise<void> {
    try {
      console.log('🧪 Testing enhanced notification system...');

      // Test new order notification
      await this.notifyNewOrder(orderId, orderCode, 'عميل تجريبي');
      
      // Wait 2 seconds between notifications
      await new Promise(resolve => setTimeout(resolve, 2000));

      // Test assignment notification
      await this.notifyOrderAssigned(orderId, orderCode, 'test-store-1', 'متجر تجريبي', 'عميل تجريبي', '+966501234567');
      
      await new Promise(resolve => setTimeout(resolve, 2000));

      // Test confirmation
      await this.notifyStoreConfirmed(orderId, orderCode, 'test-store-1', 'متجر تجريبي', '+966501234567');

      console.log('✅ Enhanced notification system test completed');
    } catch (error) {
      console.error('❌ Error testing enhanced notification system:', error);
    }
  }

  /**
   * Get notification statistics
   */
  async getNotificationStats(userType: 'admin' | 'store' | 'customer', userId?: string): Promise<{
    total: number;
    unread: number;
    today: number;
  }> {
    try {
      let query = supabase
        .from('notifications')
        .select('*', { count: 'exact' })
        .eq('recipient_type', userType);

      if (userId && userType !== 'admin') {
        query = query.eq('recipient_id', userId);
      }

      const { count: total, error: totalError } = await query;

      if (totalError) {
        console.error('❌ Error getting total notifications:', totalError);
        return { total: 0, unread: 0, today: 0 };
      }

      // Get unread count
      let unreadQuery = supabase
        .from('notifications')
        .select('*', { count: 'exact', head: true })
        .eq('recipient_type', userType)
        .eq('is_read', false);

      if (userId && userType !== 'admin') {
        unreadQuery = unreadQuery.eq('recipient_id', userId);
      }

      const { count: unread, error: unreadError } = await unreadQuery;

      if (unreadError) {
        console.error('❌ Error getting unread notifications:', unreadError);
      }

      // Get today's count
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      let todayQuery = supabase
        .from('notifications')
        .select('*', { count: 'exact', head: true })
        .eq('recipient_type', userType)
        .gte('created_at', today.toISOString());

      if (userId && userType !== 'admin') {
        todayQuery = todayQuery.eq('recipient_id', userId);
      }

      const { count: todayCount, error: todayError } = await todayQuery;

      if (todayError) {
        console.error('❌ Error getting today notifications:', todayError);
      }

      return {
        total: total || 0,
        unread: unread || 0,
        today: todayCount || 0
      };
    } catch (error) {
      console.error('❌ Error getting notification stats:', error);
      return { total: 0, unread: 0, today: 0 };
    }
  }
}

// Export singleton instance
export const enhancedOrderNotificationService = new EnhancedOrderNotificationService();
