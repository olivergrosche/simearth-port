// Dumps decompiled C, function list, call graph and global-variable references.
import ghidra.app.script.GhidraScript;
import ghidra.app.decompiler.*;
import ghidra.program.model.listing.*;
import ghidra.program.model.symbol.*;
import ghidra.program.model.address.*;
import java.io.*; import java.util.*;
public class Dump extends GhidraScript{
 public void run()throws Exception{
  String o=getScriptArgs()[0];
  DecompInterface d=new DecompInterface();ghidra.app.decompiler.DecompileOptions op=new ghidra.app.decompiler.DecompileOptions(); op.setRespectReadOnly(true); d.setOptions(op); d.openProgram(currentProgram);
  PrintWriter c=new PrintWriter(o+"/all.c"),f=new PrintWriter(o+"/functions.csv"),g=new PrintWriter(o+"/calls.csv"),r=new PrintWriter(o+"/refs.csv"),m=new PrintWriter(o+"/blocks.txt"),v=new PrintWriter(o+"/scalars.csv"),z=new PrintWriter(o+"/asm.txt");
  for(ghidra.program.model.mem.MemoryBlock b:currentProgram.getMemory().getBlocks()) m.println(b.getStart()+" "+b.getEnd()+" "+b.getName()+" x="+b.isExecute()+" init="+b.isInitialized());
  FunctionManager fm=currentProgram.getFunctionManager(); Listing L=currentProgram.getListing(); int n=0;
  for(Function fn:fm.getFunctions(true)){ if(fn.isExternal())continue; n++;
   f.println(fn.getEntryPoint()+","+fn.getName()+","+fn.getBody().getNumAddresses()+","+fn.getParameterCount()+","+fn.getCallingConventionName()+","+fn.isThunk());
   DecompileResults x=d.decompileFunction(fn,60,monitor);
   c.println("//@ "+fn.getEntryPoint()+" "+fn.getName()); if(x.decompileCompleted()) c.println(x.getDecompiledFunction().getC());
   InstructionIterator it=L.getInstructions(fn.getBody(),true);
   z.println("//@ "+fn.getEntryPoint()+" "+fn.getName());
   while(it.hasNext()){Instruction i=it.next(); z.println(i.getAddress()+"  "+i);
    String mn=i.getMnemonicString(); if(mn.equals("MOV")||mn.equals("PUSH")||mn.equals("CMP")){ ghidra.program.model.scalar.Scalar sc=i.getScalar(i.getNumOperands()-1); if(sc!=null) v.println(fn.getEntryPoint()+","+i.getAddress()+","+Long.toHexString(sc.getUnsignedValue()&0xffff)+","+mn); }
    for(Reference q:i.getReferencesFrom()){ Address t=q.getToAddress(); RefType k=q.getReferenceType();
     if(k.isCall()){ Function tf=fm.getFunctionAt(t); String nm=tf!=null?tf.getName(true):""+t;
       if(tf!=null&&tf.isThunk()&&tf.getThunkedFunction(true)!=null) nm=tf.getThunkedFunction(true).getName(true);
       g.println(fn.getEntryPoint()+","+i.getAddress()+","+t+","+nm);}
     else if(k.isData()) r.println(fn.getEntryPoint()+","+i.getAddress()+","+t+","+k+","+i.toString().replace(',',';'));
    }}}
  c.close();f.close();g.close();r.close();m.close();v.close();z.close();println("REPORT funcs="+n);
 }}
