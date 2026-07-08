import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ActivityIndicator, View } from 'react-native';

import { AuthProvider, useAuth } from './src/context/AuthContext';
import LoginScreen from './src/screens/LoginScreen';
import RegisterScreen from './src/screens/RegisterScreen';
import HomeScreen from './src/screens/HomeScreen';
import AddReportScreen from './src/screens/AddReportScreen';
import EditReportScreen from './src/screens/EditReportScreen';
import FeedbackScreen from './src/screens/FeedbackScreen';
import CommunityScreen from './src/screens/CommunityScreen';
import AdminScreen from './src/screens/AdminScreen';
import AdminReportsScreen from './src/screens/AdminReportsScreen';

const Stack = createNativeStackNavigator();

function AppNavigator() {
  const { token, user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }

  if (!token) {
    return (
      <Stack.Navigator screenOptions={{ headerStyle: { backgroundColor: '#2563eb' }, headerTintColor: '#fff', headerTitleStyle: { fontWeight: 'bold' } }}>
        <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
        <Stack.Screen name="Register" component={RegisterScreen} options={{ title: 'Daftar Akun' }} />
      </Stack.Navigator>
    );
  }

  if (user?.role === 'admin') {
    return (
      <Stack.Navigator screenOptions={{ headerStyle: { backgroundColor: '#2563eb' }, headerTintColor: '#fff', headerTitleStyle: { fontWeight: 'bold' } }}>
        <Stack.Screen name="Admin" component={AdminScreen} options={{ headerShown: false }} />
        <Stack.Screen name="AdminReports" component={AdminReportsScreen} options={{ title: 'Kelola Laporan' }} />
        <Stack.Screen name="Community" component={CommunityScreen} options={{ title: 'Ulasan Komunitas' }} />
      </Stack.Navigator>
    );
  }

  return (
    <Stack.Navigator screenOptions={{ headerStyle: { backgroundColor: '#2563eb' }, headerTintColor: '#fff', headerTitleStyle: { fontWeight: 'bold' } }}>
      <Stack.Screen name="Home" component={HomeScreen} options={{ headerShown: false }} />
      <Stack.Screen name="AddReport" component={AddReportScreen} options={{ title: 'Tambah Laporan' }} />
      <Stack.Screen name="EditReport" component={EditReportScreen} options={{ title: 'Edit Laporan' }} />
      <Stack.Screen name="Feedback" component={FeedbackScreen} options={{ title: 'Beri Feedback' }} />
      <Stack.Screen name="Community" component={CommunityScreen} options={{ title: 'Ulasan Komunitas' }} />
    </Stack.Navigator>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <NavigationContainer>
        <AppNavigator />
      </NavigationContainer>
    </AuthProvider>
  );
}
