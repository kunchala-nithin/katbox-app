import React, { useState } from 'react';
import { ActivityIndicator, Alert, Image, SafeAreaView, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useOAuth, useAuth, useClerk } from '@clerk/clerk-expo';
import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import api from '@/src/lib/api';
import { saveSession } from '@/src/lib/authStorage';
import { notifyAuthChanged } from '@/src/lib/authEvents';

export default function AdminLogin() {
  const router = useRouter();
  const { startOAuthFlow } = useOAuth({ strategy: 'oauth_google' });
  const { getToken, isLoaded } = useAuth();
  const { signOut } = useClerk();
  const [loading, setLoading] = useState(false);

  const signIn = async () => {
    if (loading) return;
    if (!isLoaded) { Alert.alert('Please wait', 'Secure sign-in is still initializing.'); return; }
    setLoading(true);
    try {
      const redirectUrl = Linking.createURL('/oauth-callback', { scheme: 'katbox-admin' });
      const { createdSessionId, setActive } = await startOAuthFlow({ redirectUrl });
      if (!createdSessionId || !setActive) return;
      await setActive({ session: createdSessionId });
      let clerkToken: string | null = null;
      for (let attempt = 0; attempt < 15 && !clerkToken; attempt++) {
        clerkToken = await getToken();
        if (!clerkToken) await new Promise((resolve) => setTimeout(resolve, 200));
      }
      if (!clerkToken) throw new Error('Clerk did not provide a valid session. Please try again.');
      const response = await api.post('/auth/admin/clerk-login', {}, { headers: { Authorization: `Bearer ${clerkToken}` } });
      const token = response.data?.token;
      const user = response.data?.user;
      if (!token || user?.isAdmin !== true) throw new Error('This Google account is not authorized for KatBox Admin.');
      await saveSession(token, user);
      notifyAuthChanged();
      router.replace('/admin/all-users' as any);
    } catch (error: any) {
      const message = error?.response?.data?.message || error?.response?.data?.code || error?.message || 'Google sign-in failed.';
      try { await signOut(); } catch {}
      Alert.alert('Admin sign-in failed', message === 'ADMIN_ACCESS_REQUIRED' ? 'This Google account is not registered as a KatBox Admin. Contact an existing administrator.' : String(message));
    } finally { setLoading(false); }
  };

  return <SafeAreaView style={styles.safe}>
    <StatusBar barStyle="light-content" backgroundColor="#0F172A" />
    <View style={styles.container}>
      <View style={styles.brand}>
        <Image source={require('../assets/images/logo.png')} style={styles.logo} resizeMode="contain" />
        <Text style={styles.brandTitle}>KATBOX</Text>
        <Text style={styles.brandSub}>ADMIN CONSOLE</Text>
      </View>
      <View style={styles.panel}>
        <Text style={styles.heading}>Welcome back</Text>
        <Text style={styles.copy}>Sign in with your authorized Google account to manage KatBox.</Text>
        <TouchableOpacity style={[styles.button, loading && styles.buttonDisabled]} onPress={signIn} disabled={loading} activeOpacity={0.85}>
          {loading ? <ActivityIndicator color="#0F172A" /> : <><Text style={styles.googleG}>G</Text><Text style={styles.buttonText}>Continue with Google</Text></>}
        </TouchableOpacity>
        <Text style={styles.footnote}>Admin access is verified securely by KatBox. A Google account alone does not grant access.</Text>
      </View>
      <Text style={styles.footer}>KATBOX • ADMINISTRATION</Text>
    </View>
  </SafeAreaView>;
}

const styles = StyleSheet.create({ safe:{flex:1,backgroundColor:'#0F172A'},container:{flex:1,justifyContent:'center',paddingHorizontal:26},brand:{alignItems:'center',marginBottom:42},logo:{width:90,height:90,marginBottom:12},brandTitle:{color:'#F8FAFC',fontSize:27,fontWeight:'900',letterSpacing:4},brandSub:{color:'#34D399',fontSize:11,fontWeight:'800',letterSpacing:3,marginTop:5},panel:{backgroundColor:'#172235',borderColor:'rgba(148,163,184,0.18)',borderWidth:1,borderRadius:24,padding:24},heading:{color:'#F8FAFC',fontSize:25,fontWeight:'800'},copy:{color:'#94A3B8',fontSize:14,lineHeight:21,marginTop:9,marginBottom:25},button:{height:56,backgroundColor:'#F8FAFC',borderRadius:14,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:12},buttonDisabled:{opacity:0.65},googleG:{fontSize:21,fontWeight:'900',color:'#4285F4'},buttonText:{color:'#0F172A',fontSize:15,fontWeight:'800'},footnote:{color:'#64748B',fontSize:11,lineHeight:17,textAlign:'center',marginTop:20},footer:{color:'#475569',fontSize:10,fontWeight:'700',letterSpacing:2,textAlign:'center',marginTop:38}});
