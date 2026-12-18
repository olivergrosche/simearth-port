// 32-bit runtime helpers: proper signatures so that callers decompile cleanly.
import ghidra.app.script.GhidraScript;
import ghidra.program.model.listing.*;
import ghidra.program.model.data.*;
import ghidra.program.model.lang.*;
import ghidra.program.model.symbol.*;
import ghidra.program.model.address.*;
public class Sig extends GhidraScript{
 Function fn(String a,String n)throws Exception{ Address x=currentProgram.getAddressFactory().getAddress(a); Function f=getFunctionAt(x); if(f==null){disassemble(x);f=createFunction(x,n);} f.setName(n,SourceType.USER_DEFINED); return f; }
 public void run()throws Exception{
  DataType L=LongDataType.dataType,I=IntegerDataType.dataType,U=UnsignedLongDataType.dataType;
  String[][] s={{"1008:2842","_aFldiv"},{"1008:28dc","_aFlmul"}};
  for(String[] q:s){ Function f=fn(q[0],q[1]); f.setCustomVariableStorage(false); f.updateFunction("__stdcall16far",new ReturnParameterImpl(L,currentProgram),Function.FunctionUpdateType.DYNAMIC_STORAGE_ALL_PARAMS,true,SourceType.USER_DEFINED,new ParameterImpl("a",L,currentProgram),new ParameterImpl("b",L,currentProgram)); f.setStackPurgeSize(8); }
  Register ax=currentProgram.getRegister("AX"),dx=currentProgram.getRegister("DX"),cl=currentProgram.getRegister("CL");
  for(String[] q:new String[][]{{"1008:29ae","_aFlshl"},{"1008:29ba","_aFlshr"}}){ Function f=fn(q[0],q[1]); f.setCustomVariableStorage(true);
   VariableStorage r=new VariableStorage(currentProgram,dx,ax);
   f.updateFunction(f.getCallingConventionName(),new ReturnParameterImpl(L,r,currentProgram),Function.FunctionUpdateType.CUSTOM_STORAGE,true,SourceType.USER_DEFINED,new ParameterImpl("v",L,r,currentProgram),new ParameterImpl("n",ByteDataType.dataType,new VariableStorage(currentProgram,cl),currentProgram)); }
  Function f=fn("1008:2822","_aFNalshr"); f.updateFunction("__stdcall16far",new ReturnParameterImpl(VoidDataType.dataType,currentProgram),Function.FunctionUpdateType.DYNAMIC_STORAGE_ALL_PARAMS,true,SourceType.USER_DEFINED,new ParameterImpl("p",new PointerDataType(L,4),currentProgram),new ParameterImpl("n",I,currentProgram)); f.setStackPurgeSize(6);
  analyzeAll(currentProgram); println("REPORT signatures set");
 }}
