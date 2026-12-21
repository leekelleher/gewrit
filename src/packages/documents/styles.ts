import { css } from 'lit';

/** What the modals of this package share. They use the tokens of the shell (`--gw-*`). */
export const modalStyles = css`
	:host {
		display: block;
		padding: 1rem 1.25rem;
		box-sizing: border-box;
	}

	h2 {
		margin: 0 0 0.75rem;
		font-size: 1rem;
	}

	p {
		margin: 0 0 1rem;
	}

	label {
		display: block;
		margin-bottom: 0.25rem;
	}

	select,
	input {
		display: block;
		width: 100%;
		box-sizing: border-box;
		margin-bottom: 0.75rem;
		padding: 0.25rem 0.5rem;
		color: inherit;
		background: var(--gw-bg, Canvas);
		border: 1px solid var(--gw-border, currentColor);
		border-radius: 0.25rem;
		font: inherit;
	}

	button {
		color: inherit;
		background: transparent;
		border: 1px solid var(--gw-border, currentColor);
		border-radius: 0.25rem;
		padding: 0.25rem 0.75rem;
		font: inherit;
		cursor: pointer;
	}

	.buttons {
		display: flex;
		justify-content: flex-end;
		gap: 0.5rem;
	}

	.error {
		margin: 0 0 0.75rem;
		color: var(--gw-danger);
	}
`;
