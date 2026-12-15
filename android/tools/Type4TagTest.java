import dev.kimos.vcard.Type4Tag;
import java.util.Arrays;
public class Type4TagTest {
  static byte[] h(String s){ s=s.replace(" ",""); byte[] b=new byte[s.length()/2]; for(int i=0;i<b.length;i++) b[i]=(byte)Integer.parseInt(s.substring(2*i,2*i+2),16); return b; }
  static String x(byte[] b){ StringBuilder s=new StringBuilder(); for(byte v:b) s.append(String.format("%02X",v)); return s.toString(); }
  static int fails=0; static void ok(boolean c,String m){ System.out.println((c?"  ✔ ":"  ✖ ")+m); if(!c) fails++; }
  public static void main(String[] a){
    // NDEF de una URI https://bvaldes-arch.github.io/-kimos-vCard./?src=nfc (prefijo 0x04 = https://)
    String url="bvaldes-arch.github.io/-kimos-vCard./?src=nfc";
    byte[] payload=new byte[url.length()+1]; payload[0]=0x04; System.arraycopy(url.getBytes(),0,payload,1,url.length());
    byte[] ndef=new byte[4+payload.length]; ndef[0]=(byte)0xD1; ndef[1]=1; ndef[2]=(byte)payload.length; ndef[3]='U'; System.arraycopy(payload,0,ndef,4,payload.length);
    Type4Tag t=new Type4Tag(ndef);
    // Secuencia que usa un lector (Android/iPhone) con una etiqueta Type 4
    ok(x(t.process(h("00A4040007D276000085010100"))).equals("9000"),"SELECT aplicación NDEF → 9000");
    ok(x(t.process(h("00A4000C02E103"))).equals("9000"),"SELECT archivo CC → 9000");
    byte[] cc=t.process(h("00B000000F"));
    ok(cc.length==17 && x(cc).startsWith("000F20") && x(cc).endsWith("9000"),"READ CC (15 bytes) → "+x(cc));
    ok(x(t.process(h("00A4000C02E104"))).equals("9000"),"SELECT archivo NDEF → 9000");
    byte[] nlen=t.process(h("00B0000002"));
    int n=((nlen[0]&0xFF)<<8)|(nlen[1]&0xFF);
    ok(n==ndef.length,"READ NLEN → "+n+" bytes");
    byte[] body=t.process(new byte[]{0x00,(byte)0xB0,0x00,0x02,(byte)n});
    ok(Arrays.equals(Arrays.copyOf(body,n),ndef) && x(body).endsWith("9000"),"READ mensaje NDEF íntegro");
    ok(x(t.process(h("00D6000001AA"))).equals("6982"),"UPDATE BINARY rechazado (solo lectura)");
    ok(x(t.process(h("00A4040007A000000003101000"))).equals("6A82"),"otra aplicación (tarjeta de pago) → 6A82, no responde");
    // lectura por bloques de un mensaje grande (vCard)
    byte[] big=new byte[700]; for(int i=0;i<big.length;i++) big[i]=(byte)i;
    Type4Tag t2=new Type4Tag(big); t2.process(h("00A4040007D276000085010100")); t2.process(h("00A4000C02E104"));
    java.io.ByteArrayOutputStream o=new java.io.ByteArrayOutputStream(); int off=0; int total=big.length+2;
    while(off<total){ int le=Math.min(0xFF,total-off); byte[] r=t2.process(new byte[]{0x00,(byte)0xB0,(byte)(off>>8),(byte)off,(byte)le}); o.write(r,0,r.length-2); off+=r.length-2; }
    byte[] all=o.toByteArray();
    ok(all.length==total && Arrays.equals(Arrays.copyOfRange(all,2,total),big),"lectura por bloques de 700 bytes (vCard grande) íntegra");
    System.out.println(fails==0?"✔ etiqueta Type 4 correcta":"✖ "+fails+" fallos"); System.exit(fails);
  }
}
