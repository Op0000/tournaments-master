const router=require('express').Router();
router.get('/api/guilds',(req,res)=>{
res.json({managed:req.user.managedGuilds,other:req.user.otherGuilds});
});
router.get('/dashboard/guild/:id',(req,res)=>res.render('guild-manage'));
router.get('/dashboard/invite/:id',(req,res)=>res.render('guild-invite'));
module.exports=router;