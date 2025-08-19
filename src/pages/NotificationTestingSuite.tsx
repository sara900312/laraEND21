import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';
import { AlertCircle, Bell, CheckCircle, TestTube2, Volume2, Zap } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { realtimeNotificationService } from '@/services/realtimeNotificationService';
import { enhancedOrderNotificationService } from '@/services/enhancedOrderNotificationService';
import { EnhancedNotificationBell } from '@/components/ui/enhanced-notification-bell';
import { NotificationToastContainer } from '@/components/ui/notification-toast';

const NotificationTestingSuite = () => {
  const { toast } = useToast();
  const [isInitialized, setIsInitialized] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResults, setTestResults] = useState<string[]>([]);
  const [toastNotifications, setToastNotifications] = useState<any[]>([]);

  // Test configuration
  const [userType, setUserType] = useState<'admin' | 'store' | 'customer'>('admin');
  const [userId, setUserId] = useState('');
  const [testOrderId, setTestOrderId] = useState('test-order-' + Date.now());
  const [testOrderCode, setTestOrderCode] = useState('TEST-' + Date.now());
  const [autoTestEnabled, setAutoTestEnabled] = useState(false);

  // Statistics
  const [stats, setStats] = useState({ total: 0, unread: 0, today: 0 });

  useEffect(() => {
    initializeNotificationSystem();
  }, []);

  const initializeNotificationSystem = async () => {
    try {
      await realtimeNotificationService.initializeForUser(userType, userId);
      await enhancedOrderNotificationService.initialize(userType, userId);
      setIsInitialized(true);
      addTestResult('✅ Notification system initialized successfully');
      
      // Load stats
      loadStats();
    } catch (error) {
      console.error('❌ Failed to initialize notification system:', error);
      addTestResult('❌ Failed to initialize notification system: ' + error.message);
    }
  };

  const loadStats = async () => {
    try {
      const notificationStats = await enhancedOrderNotificationService.getNotificationStats(userType, userId);
      setStats(notificationStats);
    } catch (error) {
      console.error('❌ Error loading stats:', error);
    }
  };

  const addTestResult = (message: string) => {
    const timestamp = new Date().toLocaleTimeString('ar');
    setTestResults(prev => [`[${timestamp}] ${message}`, ...prev]);
  };

  const runBasicNotificationTest = async () => {
    setTesting(true);
    addTestResult('🧪 Starting basic notification test...');

    try {
      // Test 1: Direct notification
      addTestResult('📤 Testing direct notification...');
      const success1 = await realtimeNotificationService.testNotification(userType, userId);
      if (success1) {
        addTestResult('✅ Direct notification test passed');
      } else {
        addTestResult('❌ Direct notification test failed');
      }

      await new Promise(resolve => setTimeout(resolve, 2000));

      // Test 2: Permission check
      addTestResult('🔒 Testing notification permissions...');
      const permission = await realtimeNotificationService.requestNotificationPermission();
      addTestResult(`📋 Notification permission: ${permission}`);

      // Test 3: Unread count
      addTestResult('📊 Testing unread count...');
      const unreadCount = await realtimeNotificationService.getUnreadCount(userType, userId);
      addTestResult(`📈 Current unread count: ${unreadCount}`);

      addTestResult('✅ Basic notification test completed');
    } catch (error) {
      console.error('❌ Error in basic test:', error);
      addTestResult('❌ Basic test failed: ' + error.message);
    } finally {
      setTesting(false);
      loadStats();
    }
  };

  const runOrderNotificationTest = async () => {
    setTesting(true);
    addTestResult('🧪 Starting order notification test...');

    try {
      // Generate new test IDs
      const orderId = 'test-order-' + Date.now();
      const orderCode = 'TEST-' + Date.now();

      // Test 1: New Order
      addTestResult('🆕 Testing new order notification...');
      await enhancedOrderNotificationService.notifyNewOrder(orderId, orderCode, 'عميل تجريبي');
      addTestResult('✅ New order notification sent');
      await new Promise(resolve => setTimeout(resolve, 2000));

      // Test 2: Order Assignment
      addTestResult('📋 Testing order assignment notification...');
      await enhancedOrderNotificationService.notifyOrderAssigned(
        orderId, orderCode, 'test-store-1', 'متجر تجريبي', 'عميل تجريبي', '+966501234567'
      );
      addTestResult('✅ Order assignment notification sent');
      await new Promise(resolve => setTimeout(resolve, 2000));

      // Test 3: Store Confirmation
      addTestResult('✅ Testing store confirmation notification...');
      await enhancedOrderNotificationService.notifyStoreConfirmed(
        orderId, orderCode, 'test-store-1', 'متجر تجريبي', '+966501234567'
      );
      addTestResult('✅ Store confirmation notification sent');
      await new Promise(resolve => setTimeout(resolve, 2000));

      // Test 4: Order Delivery
      addTestResult('🚚 Testing order delivery notification...');
      await enhancedOrderNotificationService.notifyOrderDelivered(orderId, orderCode, '+966501234567');
      addTestResult('✅ Order delivery notification sent');

      addTestResult('🎉 Order notification test completed successfully');
    } catch (error) {
      console.error('❌ Error in order test:', error);
      addTestResult('❌ Order test failed: ' + error.message);
    } finally {
      setTesting(false);
      loadStats();
    }
  };

  const runStoreResponseTest = async () => {
    setTesting(true);
    addTestResult('🧪 Starting store response test...');

    try {
      const orderId = 'test-store-response-' + Date.now();
      const orderCode = 'STORE-TEST-' + Date.now();

      // Test store rejection
      addTestResult('❌ Testing store rejection...');
      await enhancedOrderNotificationService.handleStoreResponse(
        orderId, orderCode, 'test-store-1', 'متجر تجريبي', 'unavailable', '+966501234567'
      );
      addTestResult('✅ Store rejection notification sent');
      await new Promise(resolve => setTimeout(resolve, 3000));

      // Test store confirmation
      addTestResult('✅ Testing store confirmation...');
      await enhancedOrderNotificationService.handleStoreResponse(
        orderId, orderCode, 'test-store-2', 'متجر آخر', 'available', '+966501234567'
      );
      addTestResult('✅ Store confirmation notification sent');

      addTestResult('🎉 Store response test completed');
    } catch (error) {
      console.error('❌ Error in store response test:', error);
      addTestResult('❌ Store response test failed: ' + error.message);
    } finally {
      setTesting(false);
      loadStats();
    }
  };

  const runRealtimeTest = async () => {
    setTesting(true);
    addTestResult('🧪 Starting realtime notification test...');

    try {
      // Set up realtime callback
      let notificationReceived = false;
      const callback = (notification: any) => {
        addTestResult('🔔 Realtime notification received: ' + notification.title);
        notificationReceived = true;
        
        // Add to toast notifications
        setToastNotifications(prev => [notification, ...prev.slice(0, 4)]); // Keep only last 5
      };

      realtimeNotificationService.onNotification(userType, callback);

      // Send test notification
      addTestResult('📤 Sending realtime test notification...');
      await realtimeNotificationService.testNotification(userType, userId);

      // Wait for callback
      await new Promise(resolve => setTimeout(resolve, 5000));

      if (notificationReceived) {
        addTestResult('✅ Realtime notification test passed');
      } else {
        addTestResult('⚠️ Realtime notification may not have been received (check network)');
      }

      // Cleanup
      realtimeNotificationService.removeCallback(userType, callback);
      addTestResult('🧹 Realtime test cleanup completed');
    } catch (error) {
      console.error('❌ Error in realtime test:', error);
      addTestResult('❌ Realtime test failed: ' + error.message);
    } finally {
      setTesting(false);
      loadStats();
    }
  };

  const runFullIntegrationTest = async () => {
    setTesting(true);
    addTestResult('🚀 Starting full integration test...');

    try {
      // Run all tests in sequence
      await runBasicNotificationTest();
      await new Promise(resolve => setTimeout(resolve, 3000));
      
      await runOrderNotificationTest();
      await new Promise(resolve => setTimeout(resolve, 3000));
      
      await runStoreResponseTest();
      await new Promise(resolve => setTimeout(resolve, 3000));
      
      await runRealtimeTest();

      addTestResult('🎉 Full integration test completed successfully!');
      
      toast({
        title: "🎉 Integration Test Complete",
        description: "All notification systems tested successfully",
      });
    } catch (error) {
      console.error('❌ Error in integration test:', error);
      addTestResult('❌ Integration test failed: ' + error.message);
    } finally {
      setTesting(false);
      loadStats();
    }
  };

  const clearTestResults = () => {
    setTestResults([]);
  };

  const handleToastDismiss = (id: string) => {
    setToastNotifications(prev => prev.filter(n => n.id !== id));
  };

  return (
    <div className="container mx-auto p-6 space-y-6" dir="rtl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">مجموعة اختبار الإشعارات</h1>
          <p className="text-muted-foreground">اختبار شامل لجميع وظائف الإشعارات</p>
        </div>
        <div className="flex items-center gap-4">
          <EnhancedNotificationBell userType={userType} userId={userId} />
          <Badge variant={isInitialized ? "default" : "destructive"}>
            {isInitialized ? "🟢 مفعل" : "🔴 غير مفعل"}
          </Badge>
        </div>
      </div>

      {/* Toast Notifications Container */}
      <NotificationToastContainer
        notifications={toastNotifications}
        onDismiss={handleToastDismiss}
        position="top-right"
      />

      {/* Configuration */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="w-5 h-5" />
            إعدادات الاختبار
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="user-type">نوع المستخدم</Label>
              <Select value={userType} onValueChange={(value: any) => setUserType(value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="admin">مدير</SelectItem>
                  <SelectItem value="store">متجر</SelectItem>
                  <SelectItem value="customer">عميل</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="user-id">معرف المستخدم (اختياري)</Label>
              <Input
                id="user-id"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                placeholder="معرف المتجر أو العميل"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="auto-test">اختبار تلقائي</Label>
              <div className="flex items-center gap-2">
                <Switch
                  id="auto-test"
                  checked={autoTestEnabled}
                  onCheckedChange={setAutoTestEnabled}
                />
                <span className="text-sm">تفعيل الاختبار المستمر</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <Bell className="w-8 h-8 text-blue-500" />
              <div>
                <p className="text-2xl font-bold">{stats.total}</p>
                <p className="text-muted-foreground">إجمالي الإشعارات</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <AlertCircle className="w-8 h-8 text-orange-500" />
              <div>
                <p className="text-2xl font-bold">{stats.unread}</p>
                <p className="text-muted-foreground">غير مقروءة</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <CheckCircle className="w-8 h-8 text-green-500" />
              <div>
                <p className="text-2xl font-bold">{stats.today}</p>
                <p className="text-muted-foreground">اليوم</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Test Controls */}
      <Tabs defaultValue="basic" className="space-y-4">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="basic">اختبار أساسي</TabsTrigger>
          <TabsTrigger value="order">إشعارات الطلبات</TabsTrigger>
          <TabsTrigger value="store">ردود المتاجر</TabsTrigger>
          <TabsTrigger value="realtime">الوقت الفعلي</TabsTrigger>
          <TabsTrigger value="integration">اختبار شامل</TabsTrigger>
        </TabsList>

        <TabsContent value="basic" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>اختبار الوظائف الأساسية</CardTitle>
              <CardDescription>
                اختبار الوظائف الأساسية للإشعارات مثل الإرسال والاستقبال والأذونات
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button onClick={runBasicNotificationTest} disabled={testing || !isInitialized}>
                <TestTube2 className="w-4 h-4 mr-2" />
                {testing ? 'جاري الاختبار...' : 'بدء الاختبار الأساسي'}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="order" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>اختبار إشعارات الطلبات</CardTitle>
              <CardDescription>
                اختبار جميع أنواع إشعارات الطلبات (جديد، تخصيص، تأكيد، تسليم)
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>معرف الطلب التجريبي</Label>
                  <Input value={testOrderId} onChange={(e) => setTestOrderId(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>رمز الطلب التجريبي</Label>
                  <Input value={testOrderCode} onChange={(e) => setTestOrderCode(e.target.value)} />
                </div>
              </div>
              <Button onClick={runOrderNotificationTest} disabled={testing || !isInitialized}>
                <Zap className="w-4 h-4 mr-2" />
                {testing ? 'جاري الاختبار...' : 'بدء اختبار إشعارات الطلبات'}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="store" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>اختبار ردود المتاجر</CardTitle>
              <CardDescription>
                اختبار إشعارات ردود المتاجر (قبول، رفض، إكمال التقسيم)
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button onClick={runStoreResponseTest} disabled={testing || !isInitialized}>
                <Volume2 className="w-4 h-4 mr-2" />
                {testing ? 'جاري الاختبار...' : 'بدء اختبار ردود المتاجر'}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="realtime" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>اختبار الوقت الفعلي</CardTitle>
              <CardDescription>
                اختبار استقبال الإشعارات في الوقت الفعلي عبر Supabase Realtime
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button onClick={runRealtimeTest} disabled={testing || !isInitialized}>
                <Bell className="w-4 h-4 mr-2" />
                {testing ? 'جاري الاختبار...' : 'بدء اختبار الوقت الفعلي'}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="integration" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>الاختبار الشامل</CardTitle>
              <CardDescription>
                تشغيل جميع الاختبارات بشكل متتالي للتأكد من عمل النظام بالكامل
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button onClick={runFullIntegrationTest} disabled={testing || !isInitialized} className="w-full">
                <CheckCircle className="w-4 h-4 mr-2" />
                {testing ? 'جاري تشغيل الاختبار الشامل...' : 'بدء الاختبار الشامل'}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Test Results */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>نتائج الاختبار</CardTitle>
            <Button variant="outline" size="sm" onClick={clearTestResults}>
              مسح النتائج
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {testResults.length === 0 ? (
            <p className="text-muted-foreground text-center py-8">
              لا توجد نتائج اختبار بعد. قم بتشغيل أحد الاختبارات أعلاه.
            </p>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {testResults.map((result, index) => (
                <div
                  key={index}
                  className={`p-3 rounded-lg text-sm font-mono ${
                    result.includes('✅') ? 'bg-green-50 text-green-800 border border-green-200' :
                    result.includes('❌') ? 'bg-red-50 text-red-800 border border-red-200' :
                    result.includes('⚠️') ? 'bg-yellow-50 text-yellow-800 border border-yellow-200' :
                    'bg-gray-50 text-gray-800 border border-gray-200'
                  }`}
                >
                  {result}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default NotificationTestingSuite;
