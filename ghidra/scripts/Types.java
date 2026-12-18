// Names and types from labels.csv (addr,name,comment,size) and types.csv (addr,ctype,count).
import ghidra.app.script.GhidraScript;
import ghidra.program.model.address.*;
import ghidra.program.model.data.*;
import ghidra.program.model.listing.*;
import ghidra.program.model.symbol.*;
import java.io.*; import java.util.*;
public class Types extends GhidraScript{
 DataType t(String s){ switch(s){case "u8":return ByteDataType.dataType;case "i8":return SignedByteDataType.dataType;case "u16":return UnsignedShortDataType.dataType;case "i16":return ShortDataType.dataType;case "i32":return LongDataType.dataType;case "u32":return UnsignedLongDataType.dataType;} return null; }
 public void run()throws Exception{
  String dir=getScriptArgs()[0]; int f=0,d=0; String l;
  BufferedReader r=new BufferedReader(new FileReader(dir+"/labels.csv"));
  while((l=r.readLine())!=null){ if(l.startsWith("#")||l.length()<5)continue; String[] p=l.split(",",3); Address a=currentProgram.getAddressFactory().getAddress(p[0]); if(a==null)continue;
   int seg=Integer.parseInt(p[0].substring(0,4),16); if(seg<0x1080){ Function fn=getFunctionAt(a); if(fn!=null){fn.setName(p[1],SourceType.USER_DEFINED);f++;} } }
  r=new BufferedReader(new FileReader(dir+"/types.csv"));
  while((l=r.readLine())!=null){ if(l.startsWith("#")||l.length()<5)continue; String[] p=l.split(","); Address a=currentProgram.getAddressFactory().getAddress(p[0]); int c=Integer.parseInt(p[2]); DataType b=t(p[1]); DataType x=c>1?new ArrayDataType(b,c,b.getLength()):b;
   try{ clearListing(a,a.add(x.getLength()-1)); createData(a,x); createLabel(a,p[3],true,SourceType.USER_DEFINED); d++; }catch(Exception e){ println("REPORT fail "+l+" "+e); } }
  // signatures: name(args...) all int, far cdecl
  File g=new File(dir+"/ghidra/signatures.txt"); if(g.exists()){ r=new BufferedReader(new FileReader(g)); int s=0;
   while((l=r.readLine())!=null){ if(l.startsWith("#")||l.trim().isEmpty())continue; String[] p=l.trim().split("\\s+"); Function fn=getFunctionAt(currentProgram.getAddressFactory().getAddress(p[0])); if(fn==null){println("REPORT nofn "+l);continue;}
     DataType rt=p[1].equals("void")?VoidDataType.dataType:t(p[1]); List<Parameter> ps=new ArrayList<>(); for(int i=2;i<p.length;i++){ String[] q=p[i].split(":"); ps.add(new ParameterImpl(q[1],t(q[0]),currentProgram)); }
     fn.setCustomVariableStorage(false); fn.updateFunction("__cdecl16far",new ReturnParameterImpl(rt,currentProgram),ps,Function.FunctionUpdateType.DYNAMIC_STORAGE_ALL_PARAMS,true,SourceType.USER_DEFINED); s++; } println("REPORT signatures="+s); }
  println("REPORT functions="+f+" data="+d); analyzeChanges(currentProgram);
 }}
