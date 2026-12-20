// contact.html — lógica de la página (movida desde el HTML)
document.querySelectorAll(".checkbox-label input").forEach(cb=>{
  cb.addEventListener("change",function(){this.closest(".checkbox-label").classList.toggle("checked",this.checked)})
});
document.getElementById("contactForm").addEventListener("submit",async function(e){
  e.preventDefault();
  const btn=document.getElementById("submitBtn");
  btn.disabled=true;btn.textContent="Sending...";
  document.getElementById("successAlert").hidden=true;
  document.getElementById("errorAlert").hidden=true;
  const services=[...document.querySelectorAll('input[name="service"]:checked')].map(c=>c.value).join(", ");
  const fd=new FormData(this);
  const payload={apiKey:"sf_5d5fb898042349e78402628a",subject:"New Contact — ORM Flooring",name:fd.get("first_name")+" "+fd.get("last_name"),email:fd.get("email")||"not provided",phone:fd.get("phone"),message:"Phone: "+fd.get("phone")+"\nCity: "+fd.get("city")+"\nServices: "+services+"\nMessage: "+fd.get("message")};
  try{
    const res=await fetch("https://api.staticforms.xyz/submit",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
    const r=await res.json();
    if(r.success){document.getElementById("successAlert").hidden=false;this.reset();document.querySelectorAll(".checkbox-label").forEach(l=>l.classList.remove("checked"));}
    else{document.getElementById("errorAlert").hidden=false;}
  }catch(err){document.getElementById("errorAlert").hidden=false;}
  btn.disabled=false;btn.textContent="Send Message →";
});
