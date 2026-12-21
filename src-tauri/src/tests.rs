use crate::{model::*,storage::*};
use uuid::Uuid;
pub fn sample()->(tempfile::TempDir,Session){
 let dir=tempfile::tempdir().unwrap();
 let p=Project{meta:Meta{id:Uuid::new_v4(),name:"Проект 一".into(),template:"Concept Demo".into(),..Default::default()},..Default::default()};
 let s=Session::create(dir.path(),p).unwrap();(dir,s)
}
#[test]fn roundtrip(){
 let (_dir,mut s)=sample();let mut other=Session::open(s.path.clone()).unwrap();let old=s.project.clone();
 assert_eq!(old,other.project);let mut p=old.clone();p.entities[1].name="Площадь".into();s.save(p.clone()).unwrap();
 assert!(other.save(old.clone()).is_err());assert_eq!(s.previous(&s.history().unwrap()[0]).unwrap(),old);
 assert_eq!(Session::open(s.path).unwrap().project,p)
}
#[test]fn guard(){
 let (_dir,mut s)=sample();assert!(safe(s.root(),"Assets/../x").is_err());assert!(safe(s.root(),"C:/secret").is_err());
 let mut p=s.project.clone();p.entities[0].parent=Some(p.entities[0].id);assert!(s.save(p).is_err());
 let e=std::fs::read_dir(s.root().join("Maps")).unwrap().next().unwrap().unwrap();std::fs::write(e.path(),b"{}").unwrap();assert!(Session::open(s.path).is_err());
}

#[test]fn demo_logic(){
 let (_dir,s)=sample();let p=&s.project;let a=crate::analysis::analyze(p,s.root());assert!(a.issues.iter().all(|v|serde_json::to_value(v).unwrap()["level"]!="Error"));
 let mut balance=p.entities.iter().find(|e|e.name=="Balance").unwrap().clone();
 assert!(crate::analysis::simulate(&balance,"Purchase").unwrap().contains("50 → 40"));balance.fields[0].value="9".into();
 assert!(crate::analysis::simulate(&balance,"Purchase").unwrap().contains("9 → 9"));
 let mut broken=p.clone();broken.entities.retain(|e|e.name!="Inventory");assert!(crate::analysis::analyze(&broken,s.root()).issues.len()>a.issues.len()-1);
}
