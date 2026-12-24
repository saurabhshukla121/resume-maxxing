import React from 'react';
import { Document, Page, Text, View, StyleSheet, Font, Link } from '@react-pdf/renderer';
import type { Layout, Resume } from './model';

Font.registerHyphenationCallback(word=>[word]);
export function ResumeDocument({resume,layout}:{resume:Resume;layout:Layout}) {
  const s=StyleSheet.create({
    page:{fontFamily:'Times-Roman',fontSize:layout.fontSize,lineHeight:1.16,padding:layout.margin,color:'#171717'},
    name:{fontFamily:'Times-Bold',fontSize:20,lineHeight:1.25,textAlign:'center',marginBottom:6},
    headline:{textAlign:'center',fontSize:layout.fontSize,lineHeight:1.2,marginBottom:3},
    contacts:{textAlign:'center',fontSize:layout.fontSize-0.45,marginBottom:2},
    section:{marginTop:layout.sectionGap},
    sectionHeading:{fontFamily:'Times-Bold',fontSize:layout.fontSize+1.1,textTransform:'uppercase',borderBottomWidth:0.7,borderBottomColor:'#1c1c1c',paddingBottom:1,marginBottom:3},
    entry:{marginBottom:2.2},
    headlineRow:{flexDirection:'row',justifyContent:'space-between',alignItems:'flex-start',gap:6},
    entryTitle:{fontFamily:'Times-Bold',flexGrow:1,flexShrink:1},
    entryDetail:{fontSize:layout.fontSize-0.4,textAlign:'right',flexShrink:0,maxWidth:'48%'},
    subtitle:{fontFamily:'Times-Italic',marginBottom:1},
    bulletRow:{flexDirection:'row',marginBottom:layout.lineGap,marginLeft:6},
    bulletMark:{width:9,fontSize:layout.fontSize},
    bulletText:{flex:1},
    plainLine:{marginBottom:layout.lineGap},
    link:{color:'#171717',textDecoration:'none'},
  });
  return <Document title={`${resume.name} Resume`} author={resume.name} subject="Resume"><Page size={layout.paper==='LETTER'?'LETTER':'A4'} style={s.page} wrap>
    <Text style={s.name}>{resume.name}</Text>
    {!!resume.headline&&<Text style={s.headline}>{resume.headline}</Text>}
    {!!resume.contacts.length&&<Text style={s.contacts}>{resume.contacts.map((c,i)=><React.Fragment key={i}>{i>0?' | ':''}{/^https?:\/\//i.test(c)?<Link src={c} style={s.link}>{c}</Link>:c}</React.Fragment>)}</Text>}
    {resume.sections.filter(section=>section.entries.length>0).map(section=><View key={section.id} style={s.section}>
      <Text style={s.sectionHeading} minPresenceAhead={24}>{section.heading}</Text>
      {section.entries.map(entry=><View key={entry.id} style={s.entry}>
        {(entry.title||entry.detail)&&<View style={s.headlineRow} wrap={false}><Text style={s.entryTitle}>{entry.title}</Text>{!!entry.detail&&<Text style={s.entryDetail}>{entry.detail}</Text>}</View>}
        {!!entry.subtitle&&<Text style={s.subtitle}>{entry.subtitle}</Text>}
        {entry.lines.filter(line=>line.text.trim()).map(line=>line.bullet?<View key={line.id} style={s.bulletRow} wrap={false}><Text style={s.bulletMark}>•</Text><Text style={s.bulletText}>{line.text}</Text></View>:<Text key={line.id} style={s.plainLine}>{line.text}</Text>)}
      </View>)}
    </View>)}
  </Page></Document>;
}
