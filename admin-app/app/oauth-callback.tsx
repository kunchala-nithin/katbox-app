import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
export default function OAuthCallback() { return <View style={styles.root}><ActivityIndicator size="large" color="#34D399"/><Text style={styles.text}>Completing secure Google sign-in…</Text></View>; }
const styles=StyleSheet.create({root:{flex:1,alignItems:'center',justifyContent:'center',backgroundColor:'#0F172A'},text:{marginTop:14,color:'#CBD5E1',fontSize:14,fontWeight:'600'}});
