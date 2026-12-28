"""Executa regressão em paralelo limitado, sem reutilizar resultados da build anterior."""
import argparse, concurrent.futures, subprocess, pathlib, json, sys, os, time, hashlib, shutil
from datetime import datetime, timezone
p=argparse.ArgumentParser();p.add_argument('--previous',required=True);p.add_argument('--workers',type=int,default=5);a=p.parse_args()
app='EvoluGym-R200-CANDIDATA.html'; root=pathlib.Path('qa/evidence-r200'); old=pathlib.Path(a.previous);backup=str(old/'final-gabriel/backup-gabriel.json');integral=str(old/'backup-integral/integral.json');oracle=str(old/'final/catalog/baseline.json')
jobs=[]
def add(script,out,args=(),pwa=False):
 if (root/out/'result.json').exists() and out in ('program-cycles','prescription-model'):return
 jobs.append((out,['python','qa/'+script+'.py',*(['--pwa','pwa'] if pwa else [app]),'--out',str(root/out),*args]))
def b(script,out,fixture=backup):add(script,out,['--backup',fixture])
for script,out in [('student_regression_r194','final/students'),('catalog_r195','final/catalog'),('execution_modes_r200','final/modes-strict'),('backup_flow_r198','final/backup'),('db_integrated_r200','db-integrated'),('security_text_r200','security-text'),('calculation_oracles_r199','final/oracles'),('diagnostic_r198','final/diagnostic'),('visual_r199','final/visual'),('prescription_integrity_r199','final-prescription'),('adherence_ui_r200','adherence'),('gabriel_30dias_r199','final-gabriel'),('business_stress_r200','business-stress'),('catalog_filters_r200','catalog-filters'),('exercise_semantics_r200','semantics'),('catalog_custom_backup_r200','catalog-custom-only'),('plates_ui_r200','plates-final'),('catalog_media_backup_r200','catalog-custom-backup'),('diagnostic_history_r200','diag-history'),('search_load_r200','search-load'),('student_filters_r200','student-filters'),('student_profile_crash_r200','student-profile-crash'),('student_cancel_r200','student-cancel'),('student_concurrency_r200','student-concurrency'),('student_fields_r200','student-fields'),('gabriel_30dias_r199','gabriel-repeat'),('prescription_editor_r200','prescription-editor'),('prescription_types_r200','prescription-types'),('prescription_methods_r200','prescription-methods'),('methods_execution_r200','methods-real'),('methods_program_r200','methods-program'),('training_tools_r200','training-tools'),('cardio_speed_r200','cardio-speed'),('statistics_muscles_r200','stats-muscles'),('config_workflows_r200','config-workflows'),('import_workflows_r200','import-workflows'),('import_roundtrip_r200','import-roundtrip'),('draft_tombstone_r200','draft-tombstone'),('preferences_durable_r200','preferences-durable'),('progression_r200','progression'),('base_navigation_r200','base-nav'),('prescription_model_r200','prescription-model'),('program_editor_r200','program-editor-normalized'),('gate_controls_r200','gate-controls'),('dashboard_r200','dashboard'),('agenda_r200','agenda-extra'),('agenda_timezone_r200','agenda-timezone')]:add(script,out)
for script,out in [('pwa_update_r200','final/update'),('student_entry_offline_r199','final/entry'),('pwa_r199','final/pwa'),('pwa_manifest_r200','pwa-manifest')]:add(script,out,pwa=True)
for script,out in [('rollback_r198','final/rollback'),('pdf_regression_r200','pdf'),('diagnostic_negative_r200','diag-negative'),('diagnostic_workflow_r200','diag-workflow'),('settings_navigation_r200','settings-nav'),('restore_kill_r200','journal-kill'),('restore_journal_r200','journal'),('backup_integral_r200','backup-integral'),('calendar_boundary_r200','calendar-final'),('student_mode_visual_restore_r200','student-mode-tablet-restore'),('visual_populated_r200','populated'),('student_mode_visual_r200','student-mode-visual'),('navigation_load_r200','navigation-load'),('profile_sections_r200','profile-sections'),('profile_identity_r200','profile-identity'),('students_crud_r200','students-crud-real'),('backup_history_r200','backup-history'),('students_load100_r200','students-load100'),('session_transition_r200','session-transition'),('prescription_draft_r200','prescription-draft'),('program_cycles_r200','program-cycles'),('evolution_periods_r200','evolution-periods'),('report_settings_r200','report-settings')]:b(script,out,integral if out in ('journal-kill','journal','diag-negative') else backup)
for script,out in [('student_mode_extended_r200','mode-extended'),('catalog_extended_r200','catalog-extended'),('catalog_terms_r200','catalog-terms'),('catalog_selection_mobile_r200','catalog-selection-mobile')]:add(script,out,['--oracle',oracle])
# Auditorias independentes e insumos estáveis.
b('visual_large_r200','visual-large',str(pathlib.Path('qa/fixtures-r200/fixture-100.json')))
b('db_integrity_live_r200','db-integrity-live',integral)
prior165=next(pathlib.Path('referencias').glob('*R165*html'));prior175=next(pathlib.Path('referencias').glob('*r175*html'))
add('db_migration_real_r200','db-migration-real',['--prior165',str(prior165),'--prior175',str(prior175)])
add('ux_wide_access_r200','ux-wide-access',['--backup',backup,'--axe','qa/vendor/axe.min.js'])
b('history_integrity_r200','history-integrity')
b('student_mode_tools_return_r200','student-mode-tools-return')
add('program_mobile_r200','program-mobile-confirmed')
add('agenda_mobile_r200','agenda-mobile-confirmed')
# Casos de política de arquivamento/agenda e auditoria de entradas.
b('students_crud_r200','student-archive-policy')
add('agenda_r200','agenda-policy')
add('security_limits_r200','security-limits')
add('security_surface_r200','security-surface')
add('settings_diag_access_r200','settings-diag-access')
# Casos comprovados na rodada AC e novos controles da candidata.
for script,out in [('catalog_media_backup_r200','e2e-custom-execution'),('program_editor_r200','e2e-program-copy'),('e2e_student_switch_r200','e2e-student-switch'),('storage_fault_recovery_r200','storage-fault-recovery'),('execution_modes_r200','pdf-unilateral'),('cardio_speed_r200','pdf-cardio-imperial'),('gabriel_mobile_r200','gabriel_mobile')]:add(script,out)
for script,out in [('prescription_draft_mobile_r200','prescription_draft_mobile'),('evolution_periods_mobile_r200','evolution_periods_mobile'),('pdf_large_units_r200','pdf-large-units')]:b(script,out)
for mode in ['desktop','mobile']:add('e2e_direct_abc_r200','e2e-direct-'+mode,['--oracle',oracle]+(['--mobile'] if mode=='mobile' else []))
add('pwa_network_recovery_r200','pwa-network-recovery',pwa=True)
add('diagnostic_storage_recovery_r200','diagnostic-storage-recovery')
add('diagnostic_parity_r200','diagnostic-parity',['--prior165',str(prior165),'--prior175',str(prior175)])
add('visual_compare_prior_r200','visual-prior-compare',['--prior165',str(prior165),'--prior175',str(prior175)])
b('ux_final_surfaces_r200','ux-final-surfaces')
add('ux_text_zoom_r200','ux-text-zoom')
b('ui_inventory_r200','ui-inventory')
add('css_engineering_audit_r200','css-engineering-audit')
# Mutantes isolados; não contam como aprovação funcional.
s=pathlib.Path(app).read_text()
mutants=[
 ('trunc','catalog_r195',{'const visible = res.items.slice(0, limit);':'const visible = res.items.slice(0, Math.min(limit,14));'}),
 ('swap','catalog_r195',{'"data-catalog-id": item.id,':'"data-catalog-id": item.id === "0025" ? "QA-MUTATION" : item.id,','"data-catalog-id": ex.id,':'"data-catalog-id": ex.id === "0025" ? "QA-MUTATION" : ex.id,'}),
 ('link-valid','prescription_integrity_r199',{'egProGetByStudent("prescriptions", keyStu).then(list => {':'egProGetByStudent("prescriptions", keyStu).then(async list => {','chosen = list.find(x => x.id === targetPrescId) || null;':'chosen = (await egProGetAll("prescriptions")).find(x => x.id === targetPrescId) || null;'}),
 ('math','calculation_oracles_r199',{'const adherencePct = effectiveDenominator > 0 ? Math.round((completed / effectiveDenominator) * 1000) / 10 : null;':'const adherencePct = effectiveDenominator > 0 ? Math.round((completed / effectiveDenominator) * 1000) / 10 + 1 : null;'})]
for name,script,changes in mutants:
 m=s
 for src,dst in changes.items():
  if src not in m:raise ValueError('mutante sem alvo '+name)
  m=m.replace(src,dst)
 path='/tmp/eg-r200-mutant-'+name+'.html';pathlib.Path(path).write_text(m)
 out='final/mutant-'+name;jobs.append((out,['python','qa/'+script+'.py',path,'--out',str(root/out)]))
def run(job):
 out,cmd=job;folder=root/out;folder.mkdir(parents=True,exist_ok=True)
 env=os.environ.copy()
 # Explicitly prescribe work-sets-only in prior synthetic flows; test settings separately.
 env['PYTHONPATH']=str(pathlib.Path('qa').resolve())+os.pathsep+env.get('PYTHONPATH','')
 env['EG_QA_WORK_SETS_ONLY']='1' if out in {'final/modes-strict','final/backup','db-integrated','final-gabriel','gabriel-repeat','prescription-editor','prescription-types','prescription-methods','methods-real','methods-program','draft-tombstone','training-tools','cardio-speed','progression','base-nav','stats-muscles','prescription-model','program-editor-normalized','program-mobile-confirmed','agenda-mobile-confirmed','agenda-policy','e2e-custom-execution','e2e-program-copy','e2e-student-switch','storage-fault-recovery','pdf-unilateral','pdf-cardio-imperial','gabriel_mobile','e2e-direct-desktop','e2e-direct-mobile','pwa-network-recovery','ux-final-surfaces','final/update','final/entry','mode-extended','final-prescription','semantics','final/mutant-link-valid','catalog-extended','catalog-terms','catalog-selection-mobile','catalog-custom-backup','catalog-custom-only','catalog-filters'} else '0'
 (folder/'qa-fixture-settings.json').write_text(json.dumps({'warmupSets':0 if env['EG_QA_WORK_SETS_ONLY']=='1' else 'real settings under test','appliesOnlyWhenNoPriorSettings':True,'purpose':'cenário sintético de séries efetivas; preferências padrão auditadas separadamente'}))
 started=datetime.now(timezone.utc).isoformat();begin=time.monotonic()
 with (folder/'stdout.log').open('w') as log:res=subprocess.run(cmd,stdout=log,stderr=subprocess.STDOUT,env=env)
 ended=datetime.now(timezone.utc).isoformat()
 # Arquivo bruto imutável; anotações de inspeção posteriores são derivadas separadamente.
 raw=folder/'result.json'
 if not raw.exists() and (folder/'results.json').exists():raw=folder/'results.json'
 if raw.exists():shutil.copyfile(raw,folder/'result.raw.json')
 artifacts={x.name:hashlib.sha256(x.read_bytes()).hexdigest() for x in folder.glob('result.raw.json')}
 (folder/'execution.json').write_text(json.dumps({'startedAt':started,'endedAt':ended,'durationMs':round((time.monotonic()-begin)*1000,3),'command':cmd,'buildSha256':hashlib.sha256(pathlib.Path(app).read_bytes()).hexdigest(),'pwaSha256':hashlib.sha256(pathlib.Path('pwa/index.html').read_bytes()).hexdigest(),'returnCode':res.returncode,'artifactSha256':artifacts,'environment':'Chromium/Playwright ou Python conforme executor; subprocess real'},ensure_ascii=False,indent=2))
 (folder/'exit-code.txt').write_text(str(res.returncode))
 print(out,res.returncode,flush=True);return out,res.returncode
completed=[]
for folder,cmd in jobs:
 p=root/folder/'execution.json';raw=root/folder/'result.raw.json'
 if p.exists() and raw.exists():
  x=json.loads(p.read_text())
  if x.get('buildSha256')==hashlib.sha256(pathlib.Path(app).read_bytes()).hexdigest() and x.get('artifactSha256',{}).get('result.raw.json')==hashlib.sha256(raw.read_bytes()).hexdigest():
   completed.append((folder,x['returnCode']))
remaining=[j for j in jobs if j[0] not in dict(completed)]
print('Retomar',remaining,flush=True)
# Jobs skipped by add() due to proof already present still have receipts.
for p in root.rglob('execution.json'):
 folder=str(p.parent.relative_to(root))
 if folder.startswith('final/canonical/'):continue
 if folder not in dict(completed) and folder not in [j[0] for j in remaining]:
  x=json.loads(p.read_text());raw=p.parent/'result.raw.json'
  if raw.exists() and x.get('buildSha256')==hashlib.sha256(pathlib.Path(app).read_bytes()).hexdigest() and x.get('artifactSha256',{}).get('result.raw.json')==hashlib.sha256(raw.read_bytes()).hexdigest():completed.append((folder,x['returnCode']))
with concurrent.futures.ThreadPoolExecutor(max_workers=a.workers) as pool:results=completed+list(pool.map(run,remaining))
(root/'final/batch-status.txt').write_text('\n'.join(f'{o}:{rc}' for o,rc in results))
