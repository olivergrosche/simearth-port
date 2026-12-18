// Finds code that auto-analysis missed: gaps in code blocks that follow a terminator -> disassemble + create function.
import ghidra.app.script.GhidraScript;
import ghidra.program.model.listing.*;
import ghidra.program.model.mem.*;
import ghidra.program.model.address.*;
public class Fill extends GhidraScript{
 public void run()throws Exception{
  Listing L=currentProgram.getListing(); Memory M=currentProgram.getMemory(); int made=0;
  for(int pass=0;pass<6;pass++){ int before=made;
   for(MemoryBlock b:M.getBlocks()){ if(!b.isExecute())continue;
    Address a=b.getStart(), e=b.getEnd();
    while(a!=null&&a.compareTo(e)<0){
     CodeUnit u=L.getCodeUnitAt(a);
     if(u instanceof Instruction){ a=u.getMaxAddress().next(); continue; }
     Data d=L.getDataAt(a); if(d!=null&&d.isDefined()){ a=d.getMaxAddress().next(); continue; }
     // undefined byte
     int v=M.getByte(a)&255; int w=a.compareTo(e)<0?M.getByte(a.next())&255:0;
     boolean pro=(v==0x55&&w==0x8b)||(v==0xc8)||(v==0x56&&w==0x57)||(v==0x57&&w==0x56)||(v==0x8c&&w==0xd8)||(v==0x1e&&w==0x58)||(v==0xb8)||(v==0x83&&w==0xec)||(v==0xa1)||(v==0x33&&w==0xc0)||(v==0x56)||(v==0x57)||(v==0x2b&&w==0xc0)||(v==0x9a)||(v==0xe8)||(v==0xc7&&w==6)||(v==0x83&&w==0x3e)||(v==0x6a)||(v==0x1e)||(v==0x0e)||(v==0x68)||(v==0x8b)||(v==0x80&&w==0x3e)||(v==0xff&&w==0x36)||(v==0xc4&&w==0x5e)||(v==0x53)||(v==0x50);
     Instruction p=L.getInstructionBefore(a);
     boolean after=p==null||a.subtract(p.getMaxAddress())<=2&&p.getFallThrough()==null||a.equals(b.getStart());
     if(pro&&after){ if(disassemble(a)&&L.getInstructionAt(a)!=null){ if(getFunctionContaining(a)==null&&createFunction(a,null)!=null) made++; a=a.next(); continue;} }
     a=a.next();
    }}
   analyzeChanges(currentProgram);
   if(made==before)break; }
  long un=0; StringBuilder s=new StringBuilder();
  for(MemoryBlock b:M.getBlocks()){ if(!b.isExecute())continue; long n=0,fn=0;
   for(Address a=b.getStart();a!=null&&a.compareTo(b.getEnd())<=0;a=a.next()){ if(L.getInstructionContaining(a)!=null)n++; if(getFunctionContaining(a)!=null)fn++; if(a.equals(b.getEnd()))break; }
   s.append(b.getStart()+" size="+b.getSize()+" code="+n+" infunc="+fn+"\n"); }
  println("REPORT created="+made+"\n"+s);
 }}
