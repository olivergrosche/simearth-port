// Before analysis: the segment words MSC keeps in DGROUP (one per far extern) are load-time constants.
import ghidra.app.script.GhidraScript;
import ghidra.program.model.address.*;
import ghidra.program.model.data.*;
import ghidra.program.model.listing.*;
import java.io.*;
public class Pre extends GhidraScript{
 public void run()throws Exception{
  int n=0; BufferedReader r=new BufferedReader(new FileReader(getScriptArgs()[0])); String l;
  while((l=r.readLine())!=null){ String[] p=l.split(" "); Address a=currentProgram.getAddressFactory().getAddress("10a0:"+p[0]);
   clearListing(a,a.add(1)); Data d=createData(a,new WordDataType()); MutabilitySettingsDefinition.DEF.setChoice(d,MutabilitySettingsDefinition.CONSTANT); n++; }
  println("REPORT segwords="+n);
 }}
