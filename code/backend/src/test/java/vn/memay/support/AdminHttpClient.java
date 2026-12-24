package vn.memay.support;
import java.net.*;
import java.net.http.*;
import java.nio.charset.StandardCharsets;
import tools.jackson.databind.*;
import tools.jackson.databind.json.JsonMapper;
public final class AdminHttpClient {
 public static final ObjectMapper JSON=JsonMapper.builder().build();
 private final int port;private final HttpClient client=HttpClient.newBuilder().cookieHandler(new CookieManager(null,CookiePolicy.ACCEPT_ALL)).build();
 public AdminHttpClient(int port){this.port=port;}
 public static String json(Object value){return JSON.writeValueAsString(value);}
 public static JsonNode tree(HttpResponse<String> response){return JSON.readTree(response.body());}
 public void login(String email)throws Exception{
  String token=tree(send("GET","/api/v1/auth/csrf",null,false)).path("token").asString();
  var req=HttpRequest.newBuilder(URI.create("http://127.0.0.1:"+port+"/api/v1/auth/login")).header("Content-Type","application/x-www-form-urlencoded").header("X-CSRF-TOKEN",token).POST(HttpRequest.BodyPublishers.ofString("username="+URLEncoder.encode(email,StandardCharsets.UTF_8)+"&password=test-password-123")).build();
  if(client.send(req,HttpResponse.BodyHandlers.ofString()).statusCode()!=200)throw new IllegalStateException("Test login failed");
 }
 public HttpResponse<String> send(String method,String path,String body,boolean csrf)throws Exception{
  var b=HttpRequest.newBuilder(URI.create("http://127.0.0.1:"+port+path));
  if(csrf)b.header("X-CSRF-TOKEN",tree(send("GET","/api/v1/auth/csrf",null,false)).path("token").asString());
  if(body!=null)b.header("Content-Type","application/json");
  return client.send(b.method(method,body==null?HttpRequest.BodyPublishers.noBody():HttpRequest.BodyPublishers.ofString(body)).build(),HttpResponse.BodyHandlers.ofString());
 }
 public HttpResponse<String> upload(String path,long version,byte[] file,boolean csrf)throws Exception{
  String boundary="test"+java.util.UUID.randomUUID();var bytes=new java.io.ByteArrayOutputStream();
  bytes.write(("--"+boundary+"\r\nContent-Disposition: form-data; name=\"version\"\r\n\r\n"+version+"\r\n--"+boundary+"\r\nContent-Disposition: form-data; name=\"file\"; filename=\"cover.jpg\"\r\nContent-Type: image/jpeg\r\n\r\n").getBytes(StandardCharsets.UTF_8));bytes.write(file);bytes.write(("\r\n--"+boundary+"--\r\n").getBytes(StandardCharsets.UTF_8));
  var b=HttpRequest.newBuilder(URI.create("http://127.0.0.1:"+port+path)).header("Content-Type","multipart/form-data; boundary="+boundary);
  if(csrf)b.header("X-CSRF-TOKEN",tree(send("GET","/api/v1/auth/csrf",null,false)).path("token").asString());
  return client.send(b.POST(HttpRequest.BodyPublishers.ofByteArray(bytes.toByteArray())).build(),HttpResponse.BodyHandlers.ofString());
 }
 public HttpResponse<byte[]> download(String path,String... headers)throws Exception{
  var request=HttpRequest.newBuilder(URI.create("http://127.0.0.1:"+port+path));if(headers.length>0)request.headers(headers);
  return client.send(request.GET().build(),HttpResponse.BodyHandlers.ofByteArray());
 }
 /** The file itself is the body, without multipart. */
 public HttpResponse<String> raw(String path,HttpRequest.BodyPublisher file,boolean csrf)throws Exception{
  var request=HttpRequest.newBuilder(URI.create("http://127.0.0.1:"+port+path)).header("Content-Type","video/mp4");
  if(csrf)request.header("X-CSRF-TOKEN",tree(send("GET","/api/v1/auth/csrf",null,false)).path("token").asString());
  return client.send(request.POST(file).build(),HttpResponse.BodyHandlers.ofString());
 }
 public HttpResponse<String> multipart(String path,String filename,byte[] file,java.util.Map<String,String> fields,boolean csrf)throws Exception {
  String boundary="import"+java.util.UUID.randomUUID();var bytes=new java.io.ByteArrayOutputStream();
  for(var e:fields.entrySet())bytes.write(("--"+boundary+"\r\nContent-Disposition: form-data; name=\""+e.getKey()+"\"\r\n\r\n"+e.getValue()+"\r\n").getBytes(StandardCharsets.UTF_8));
  bytes.write(("--"+boundary+"\r\nContent-Disposition: form-data; name=\"file\"; filename=\""+filename+"\"\r\nContent-Type: application/octet-stream\r\n\r\n").getBytes(StandardCharsets.UTF_8));bytes.write(file);bytes.write(("\r\n--"+boundary+"--\r\n").getBytes(StandardCharsets.UTF_8));
  var request=HttpRequest.newBuilder(URI.create("http://127.0.0.1:"+port+path)).header("Content-Type","multipart/form-data; boundary="+boundary);
  if(csrf)request.header("X-CSRF-TOKEN",tree(send("GET","/api/v1/auth/csrf",null,false)).path("token").asString());
  return client.send(request.POST(HttpRequest.BodyPublishers.ofByteArray(bytes.toByteArray())).build(),HttpResponse.BodyHandlers.ofString());
 }
 public record Part(String name,String filename,String type,byte[] body){}
 public HttpResponse<String> parts(String path,java.util.List<Part> parts,boolean csrf)throws Exception{
  String boundary="parts"+java.util.UUID.randomUUID();var bytes=new java.io.ByteArrayOutputStream();
  for(var p:parts){bytes.write(("--"+boundary+"\r\nContent-Disposition: form-data; name=\""+p.name()+"\""+(p.filename()==null?"":"; filename=\""+p.filename()+"\"")+"\r\nContent-Type: "+p.type()+"\r\n\r\n").getBytes(StandardCharsets.UTF_8));bytes.write(p.body());bytes.write("\r\n".getBytes(StandardCharsets.UTF_8));}
  bytes.write(("--"+boundary+"--\r\n").getBytes(StandardCharsets.UTF_8));
  var request=HttpRequest.newBuilder(URI.create("http://127.0.0.1:"+port+path)).header("Content-Type","multipart/form-data; boundary="+boundary);
  if(csrf)request.header("X-CSRF-TOKEN",tree(send("GET","/api/v1/auth/csrf",null,false)).path("token").asString());
  return client.send(request.POST(HttpRequest.BodyPublishers.ofByteArray(bytes.toByteArray())).build(),HttpResponse.BodyHandlers.ofString());
 }
}
