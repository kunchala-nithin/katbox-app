import React, { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { router } from 'expo-router';
import { getToken, getUser, refreshUser } from '@/src/lib/authStorage';
import { isTokenExpired } from '@/src/lib/jwtUtils';
export default function Index() {
 useEffect(() => { let active=true; (async()=>{ try { const token=await getToken(); const cached=await getUser(); if(!token || isTokenExpired(token) || cached?.isAdmin!==true){ if(active) router.replace('/login' as any); return; } const fresh=await refreshUser(); if(active) router.replace(fresh?.isAdmin===true?'/admin/all-users' as any:'/login' as any); } catch { if(active) router.replace('/login' as any); } })(); return ()=>{active=false}; },[]);
 return <View style={{flex:1,backgroundColor:'#0F172A',alignItems:'center',justifyContent:'center'}}><ActivityIndicator color="#34D399" size="large"/></View>;
}
