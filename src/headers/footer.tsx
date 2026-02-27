import React from "react";
import "../styles/headerFooter.css";

const Footer: React.FC = () => {
	return (
		<footer className='footer'>
			<div className='footer-container'>
				<div className='footer-left'>
					<p>
						&copy; {new Date().getFullYear()} Planner. Todos los derechos reservados.
						<a href='/aviso-legal'>Aviso Legal</a>
					</p>
				</div>
				<div className='footer-right'>
					<p>
						Creado por{" "}
						<a href='https://baqistudio.com' target='_blank'>
							baqi studio
						</a>
					</p>
				</div>
			</div>
		</footer>
	);
};

export default Footer;
